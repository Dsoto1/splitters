import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { EffectShape, EffectsWorld, Vec3 } from '@tiletrigger/shared';
import { SkeletonSpace } from './characterAnimator.ts';
import { FRESH_SECONDS, RAGDOLL_BUDGET, type RagdollTier } from './ragdollBudget.ts';
import { planJoints, type PlanSegment } from './ragdollJoints.ts';

type Body = ReturnType<EffectsWorld['addBody']>;
type Joint = ReturnType<EffectsWorld['ballJoint']>;

/** One limb segment: a capsule from joint `from` to joint `to`, posing the bone at `from`. */
/** Ball-jointed to its `parent` segment, limited as that kind of joint (ragdollJoints.ts). */
interface Segment extends PlanSegment {
  radius: number;
  /** Extend past `to` (hands, feet, the head's crown), metres. */
  extend?: number;
}

/** Full tier: ten capsules (torso, head, upper and lower arms, thighs, shins). */
const FULL: readonly Segment[] = [
  { bone: 'pelvis', from: 'pelvis', to: 'neck_01', radius: 0.14 },
  { bone: 'neck_01', from: 'neck_01', to: 'Head', radius: 0.1, extend: 0.18, parent: { segment: 'pelvis', at: 'neck_01', joint: 'neck' } },
  ...(['l', 'r'] as const).flatMap((s): Segment[] => [
    { bone: `upperarm_${s}`, from: `upperarm_${s}`, to: `lowerarm_${s}`, radius: 0.055, side: s, parent: { segment: 'pelvis', at: `upperarm_${s}`, joint: 'shoulder' } },
    { bone: `lowerarm_${s}`, from: `lowerarm_${s}`, to: `hand_${s}`, radius: 0.05, extend: 0.1, side: s, parent: { segment: `upperarm_${s}`, at: `lowerarm_${s}`, joint: 'elbow' } },
    { bone: `thigh_${s}`, from: `thigh_${s}`, to: `calf_${s}`, radius: 0.075, side: s, parent: { segment: 'pelvis', at: `thigh_${s}`, joint: 'hip' } },
    { bone: `calf_${s}`, from: `calf_${s}`, to: `foot_${s}`, radius: 0.06, extend: 0.08, side: s, parent: { segment: `thigh_${s}`, at: `calf_${s}`, joint: 'knee' } },
  ]),
];

/** Cheap tier: pelvis, chest and head; the limbs hang in a limp pose (CharacterAnimator.ragdoll('limp')). */
const CHEAP: readonly Segment[] = [
  { bone: 'pelvis', from: 'pelvis', to: 'spine_02', radius: 0.15 },
  { bone: 'spine_02', from: 'spine_02', to: 'neck_01', radius: 0.15, parent: { segment: 'pelvis', at: 'spine_02', joint: 'spine' } },
  { bone: 'neck_01', from: 'neck_01', to: 'Head', radius: 0.1, extend: 0.18, parent: { segment: 'spine_02', at: 'neck_01', joint: 'neck' } },
];

/** A standard body's parts, to park in the pool before the first death (sizes near the mannequin's). */
export const RAGDOLL_PREWARM: readonly { key: string; shape: EffectShape }[] = [
  ...FULL.map((s) => ({ key: `full:${s.bone}`, shape: { kind: 'capsule' as const, halfHeight: s.bone === 'pelvis' ? 0.2 : s.bone === 'neck_01' ? 0.06 : 0.12, radius: s.radius } })),
  ...CHEAP.map((s) => ({ key: `cheap:${s.bone}`, shape: { kind: 'capsule' as const, halfHeight: 0.08, radius: s.radius } })),
];

/**
 * A cheap body's limbs, which no capsule carries: each lies down on the floor under it as the body comes to rest
 * (layLimbs). Shoulder or hip, elbow or knee, hand or foot, with how thick the limb is at the last two (m).
 */
const LIMBS: readonly (readonly [root: string, mid: string, end: string, midRadius: number, endRadius: number])[] = (['l', 'r'] as const).flatMap((s) => [
  [`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`, 0.055, 0.05] as const,
  [`thigh_${s}`, `calf_${s}`, `foot_${s}`, 0.075, 0.06] as const,
]);
/** How quickly the limbs go down once the body has slowed (per second of simulated time), and how far below a joint a floor still counts (m). */
const LAY_RATE = 9;
const LAY_REACH = 1.2;

interface Part {
  seg: Segment;
  key: string;
  bone: TransformNode;
  body: Body;
  /** Body rotation (and its inverse) and the bone's rotation (skeleton space) at the moment of death. */
  body0: Quaternion;
  body0Inv: Quaternion;
  bone0: Quaternion;
}

/** Slowed (m/s): the first tumble is over and a body on the ground settles. */
const SLOWED = 0.8;

/** A torso is lying when its long axis points up no more than this (about 35° off level). */
const LYING = 0.57;

/** A body that isn't lying and whose trunk turns faster than this (rad/s) is still tipping over. */
const TIPPING = 0.3;

/**
 * A full ragdoll's back is one stiff piece: a body that comes down on its seat or its knees can stay so, upright,
 * leaning on nothing. Once its neck has kept its place (within SWAY, m) for SITS_AFTER (s) it slumps over to a side, at
 * SLUMP (rad/s) at least until it lies, for no longer than SLUMPS (s).
 */
const SITS_AFTER = 0.25;
const SWAY = 0.04;
const SLUMP = 2;
const SLUMPS = 1.2;
/** What is this close to its neck (m) bears it: a wall beside it, a stair or a bank under it. */
const BORNE = 0.35;
/** How far to each side of its neck it looks for room to go down (m). */
const ROOM = 0.9;

/** Scratch values for posing (one ragdoll is posed at a time). */
const TMP = { now: new Quaternion(), delta: new Quaternion(), q: new Quaternion(), m: new Matrix(), m2: new Matrix(), arc: new Quaternion() };

/**
 * A ragdoll: on death the character's body becomes physics capsules joined at
 * the joints, thrown by whatever killed them, and the skeleton follows the
 * bodies. Drawn only: it lives in the client's effects world and never touches
 * the game. Full tier: ten capsules; cheap tier: pelvis, chest and head (the
 * limbs hang limp, and lie down on the floor as it settles). Bodies come from the effects world's pool and go back to
 * it when the ragdoll freezes: once it rests (or after RAGDOLL_BUDGET's time)
 * the pose stays as it is and costs nothing per frame.
 *
 * Each bone takes its capsule's rotation since death, carried into the
 * skeleton's own space (the glTF import mirrors the scene above it), so
 * twists come through as well as swings.
 */
export class Ragdoll {
  private readonly parts: Part[] = [];
  private readonly joints: Joint[] = [];
  private readonly space: SkeletonSpace;
  private readonly toSpace: Matrix;
  private readonly fromSpace: Matrix;
  private readonly pelvis: TransformNode;
  private readonly rootJoint: TransformNode;
  /** The root's and pelvis's positions at death, and the root's local linear transform (skeleton space → its parent's). */
  private readonly root0: Vector3;
  private readonly pelvis0: Vector3;
  private readonly rootLinear: Matrix;
  /** Pelvis joint relative to the torso capsule's centre (world, at death, in the capsule's frame). */
  private readonly pelvisLocal: Vec3;
  /** The effects world's step count at death: age is simulated time, so a slow frame doesn't cut a fall short. */
  private born: number;
  private settled = false;
  /** The effects world's step count since the body has lain still on the ground (-1: moving). */
  private restSince = -1;
  /** From the torso capsule's middle to its ends, the hips and the neck (m). */
  private readonly trunk: number;
  /** Where its neck has kept its place, since the effects world's step `since`. */
  private readonly sat = { x: 0, y: 0, z: 0, since: 0 };
  /** The turn it slumps over with (rad/s, about a level axis), since a step; and how often it has slumped. */
  private slump: { x: number; z: number; since: number } | null = null;
  private slumped = 0;
  /** No longer simulated: the bodies went back to the pool and the pose stays as it is. */
  frozen = false;
  /** The world's step count when the limbs were last laid (layLimbs). */
  private laidAt = -1;

  constructor(
    private readonly world: EffectsWorld,
    private readonly skeleton: ReadonlyMap<string, TransformNode>,
    rootJoint: TransformNode,
    push: Vec3,
    readonly tier: Exclude<RagdollTier, 'posed'> = 'full',
    /** The way the body faced (horizontal), to tell its front from its back whatever the rig. */
    facing: Vec3 | null = null,
  ) {
    const joints = skeleton;
    this.born = world.steps;
    this.space = new SkeletonSpace(rootJoint);
    rootJoint.computeWorldMatrix(true);
    // Linear parts only: rotations are carried between world and skeleton space by conjugation.
    this.fromSpace = rootJoint.getWorldMatrix().clone().setTranslation(Vector3.Zero());
    this.toSpace = this.fromSpace.clone().invert();
    this.pelvis = joints.get('pelvis')!;
    this.rootJoint = rootJoint;
    this.root0 = rootJoint.position.clone();
    this.pelvis0 = this.pelvis.position.clone();
    const parentWorld = (rootJoint.parent as TransformNode | null)?.computeWorldMatrix(true) ?? Matrix.Identity();
    this.rootLinear = rootJoint.getWorldMatrix().multiply(Matrix.Invert(parentWorld)).setTranslation(Vector3.Zero());
    const world0 = (n: string) => {
      const j = joints.get(n)!;
      j.computeWorldMatrix(true);
      return j.getAbsolutePosition().clone();
    };
    const byName = new Map<string, Part>();
    // The joints' frames and limits, made from where the joints are at death (ragdollJoints.ts), whatever
    // way the rig's bones point.
    const plan = planJoints((n) => (joints.get(n) ? world0(n) : null), tier === 'full' ? FULL : CHEAP, facing ? new Vector3(facing.x, 0, facing.z) : null);
    const segs = (tier === 'full' ? FULL : CHEAP).filter((seg) => joints.get(seg.bone) && plan.dirs.has(seg.bone));
    for (const seg of segs) {
      const bone = joints.get(seg.bone)!;
      const a = world0(seg.from);
      let b = world0(seg.to);
      const axis = plan.dirs.get(seg.bone)!;
      if (seg.extend) b = b.add(axis.scale(seg.extend));
      const full = Vector3.Distance(a, b);
      const rot = new Quaternion();
      Quaternion.FromUnitVectorsToRef(Vector3.Up(), axis, rot);
      const mid = a.add(b).scale(0.5);
      const half = Math.max(0.01, full / 2 - seg.radius);
      // Limbs fly a little looser than the torso, which takes the brunt of the hit.
      const share = seg.bone === 'pelvis' ? 1 : 0.8;
      const key = `${tier}:${seg.bone}`;
      const body = this.world.takeRagdollBody(key, { kind: 'capsule', halfHeight: half, radius: seg.radius }, mid, rot, {
        vel: { x: push.x * share + (Math.random() - 0.5) * 0.6, y: push.y * share, z: push.z * share + (Math.random() - 0.5) * 0.6 },
        spin: { x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: (Math.random() - 0.5) * 2 },
        density: seg.bone === 'pelvis' ? 1.2 : 0.9,
      });
      const part: Part = { seg, key, bone, body, body0: rot.clone(), body0Inv: Quaternion.Inverse(rot), bone0: this.space.rot(bone) };
      this.parts.push(part);
      byName.set(seg.bone, part);
      if (seg.parent) {
        const p = byName.get(seg.parent.segment);
        const j = plan.joints.get(seg.bone);
        if (p && j) {
          const at = world0(seg.parent.at);
          // Each frame in its body's own space (the bodies stand as they were made: rotations body0).
          const frameA = p.body0Inv.multiply(j.parent);
          const frameB = part.body0Inv.multiply(j.child);
          this.joints.push(
            this.world.ballJoint(p.body, body, this.local(p.body, at), this.local(body, at), {
              frameA: { x: frameA.x, y: frameA.y, z: frameA.z, w: frameA.w },
              frameB: { x: frameB.x, y: frameB.y, z: frameB.z, w: frameB.w },
              ...j.limits,
            }),
          );
        }
      }
    }
    const torso = byName.get('pelvis')!;
    this.pelvisLocal = this.local(torso.body, world0('pelvis'));
    this.trunk = Vector3.Distance(world0(torso.seg.from), world0(torso.seg.to)) / 2;
  }

  /** Physics bodies this ragdoll keeps awake (0 once frozen). */
  get bodies(): number {
    return this.frozen ? 0 : this.parts.length;
  }

  /** The torso's velocity now (a ragdoll dropping a tier hands it on). */
  get velocity(): Vec3 {
    const torso = this.parts[0]?.body;
    if (!torso || this.frozen) return { x: 0, y: 0, z: 0 };
    const v = torso.linvel();
    return { x: v.x, y: v.y, z: v.z };
  }

  /** A world point in a body's own frame. */
  private local(body: Body, p: Vector3): Vec3 {
    const t = body.translation();
    const r = body.rotation();
    const inv = Quaternion.Inverse(new Quaternion(r.x, r.y, r.z, r.w));
    const v = p.subtract(new Vector3(t.x, t.y, t.z)).applyRotationQuaternion(inv);
    return { x: v.x, y: v.y, z: v.z };
  }

  /** A world rotation in skeleton space: S⁻¹·Δ·S on the linear parts (row vectors: v·toSpace⁻¹·Δ·toSpace). A scratch value. */
  private carried(delta: Quaternion): Quaternion {
    Matrix.FromQuaternionToRef(delta, TMP.m);
    this.fromSpace.multiplyToRef(TMP.m, TMP.m2);
    TMP.m2.multiplyToRef(this.toSpace, TMP.m);
    TMP.m.decompose(undefined, TMP.q);
    return TMP.q;
  }

  /**
   * Cheap tier: the limbs onto the floor, `weight` of the way from how they are. They hold the death animation's last
   * pose, made for a body flat on its back; one lying on its side or face stood an arm up in the air and put the other
   * through the floor (DEATH-POSE: 118 of 142 cheap bodies). Each part keeps the way it points and turns down (or up)
   * about its joint until its far end rests on the floor there, the upper part first.
   */
  private layLimbs(weight: number): void {
    const joint = (n: string): Vector3 | null => {
      const j = this.skeleton.get(n);
      if (!j) return null;
      j.computeWorldMatrix(true);
      return j.getAbsolutePosition().clone();
    };
    const turn = (bone: string, far: string, radius: number): void => {
      const a = joint(bone);
      const b = joint(far);
      if (!a || !b) return;
      const d = b.subtract(a);
      const len = d.length();
      if (len < 1e-3) return;
      d.scaleInPlace(1 / len);
      // The way it points along the ground; one standing straight up or down goes out from the chest.
      const flat = new Vector3(d.x, 0, d.z);
      if (flat.length() < 0.1) {
        const chest = joint('spine_02') ?? this.pelvis.getAbsolutePosition();
        flat.set(a.x - chest.x, 0, a.z - chest.z);
        if (flat.length() < 0.02) flat.set(1, 0, 0);
      }
      flat.normalize();
      const over = { x: a.x + flat.x * len * 0.9, y: a.y + 0.25, z: a.z + flat.z * len * 0.9 };
      const hit = this.world.raycast(over, { x: 0, y: -1, z: 0 }, LAY_REACH);
      // No floor there (over an edge): it hangs. A floor that starts higher than the joint (a wall, a crate) counts as level.
      const fall = hit ? Math.max(-0.1, Math.min(len, a.y - (over.y - hit.dist + radius))) : len;
      const down = Math.min(0.98, Math.max(-0.98, fall / len));
      const want = flat.scale(Math.sqrt(1 - down * down));
      want.y = -down;
      Quaternion.FromUnitVectorsToRef(d, want, TMP.arc);
      const node = this.skeleton.get(bone)!;
      this.space.setRot(node, this.carried(TMP.arc).multiply(this.space.rot(node)), weight);
    };
    for (const [root, mid, end, midRadius, endRadius] of LIMBS) {
      turn(root, mid, midRadius);
      turn(mid, end, endRadius);
    }
  }

  /** The torso is on something: slow in the air (the top of a jump pad's arc) is not at rest. One short ray. */
  private get grounded(): boolean {
    const t = this.parts[0]?.body.translation();
    return !t || !!this.world.raycast({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 }, 0.75);
  }

  /** Lying on the ground, slowing, every part of it: it can stop where it is (one leaning upright against something isn't lying). */
  get down(): boolean {
    if (this.frozen || !this.settled || !this.grounded) return false;
    // A full body's arms and legs fall by themselves, after its torso: stopped too soon, an arm stayed up in the air.
    for (const p of this.parts) {
      const v = p.body.linvel();
      if (Math.hypot(v.x, v.y, v.z) >= SLOWED) return false;
    }
    return this.lying;
  }

  /** The torso lies: its capsule runs along its own Y, and that points up no more than LYING. */
  private get lying(): boolean {
    const r = this.parts[0]?.body.rotation();
    return !r || Math.abs(1 - 2 * (r.x * r.x + r.z * r.z)) < LYING;
  }

  /** From the torso's middle to its upper end: the neck (the hips of one on its head). */
  private get reach(): Vec3 {
    const r = this.parts[0]!.body.rotation();
    const up = 1 - 2 * (r.x * r.x + r.z * r.z);
    const k = up < 0 ? -this.trunk : this.trunk;
    return { x: 2 * (r.x * r.y - r.w * r.z) * k, y: up * k, z: 2 * (r.y * r.z + r.w * r.x) * k };
  }

  /** Sitting or kneeling: it isn't lying, and its neck has kept its place a moment. Asked every step once it has settled. */
  private sits(): boolean {
    const t = this.parts[0]!.body.translation();
    const r = this.reach;
    const [x, y, z] = [t.x + r.x, t.y + r.y, t.z + r.z];
    if (Math.hypot(x - this.sat.x, y - this.sat.y, z - this.sat.z) > SWAY) Object.assign(this.sat, { x, y, z, since: this.world.steps });
    return !this.lying && (this.world.steps - this.sat.since) / 60 >= SITS_AFTER;
  }

  /** Begins to slump over, across the way it leans, to the side with more room. False when it lies, or something bears it. */
  private slumpOver(): boolean {
    if (this.lying || this.slumped >= 2) return false;
    const t = this.parts[0]!.body.translation();
    const r = this.reach;
    const neck = { x: t.x + r.x, y: t.y + r.y, z: t.z + r.z };
    if (this.world.raycast(neck, { x: 0, y: -1, z: 0 }, BORNE)) return false;
    const flat = Math.hypot(r.x, r.z);
    const [x, z] = flat < 0.02 ? [1, 0] : [r.x / flat, r.z / flat];
    // Turning about its lean takes the neck to (-z, x), or to the other side (there at the second try).
    const room = (s: number): number => this.world.raycast(neck, { x: -z * s, y: 0, z: x * s }, ROOM)?.dist ?? ROOM;
    let side = room(-1) > room(1) ? -1 : 1;
    if (this.slumped && room(-side) > BORNE) side = -side;
    if (room(side) <= BORNE || this.world.raycast(neck, { x, y: 0, z }, BORNE)) return false;
    const times = this.slumped;
    this.kick();
    this.slumped = times + 1;
    this.slump = { x: x * SLUMP * side, z: z * SLUMP * side, since: this.world.steps };
    return true;
  }

  /** Goes on slumping: its back, head and arms turn about the torso's lower end, no slower than SLUMP. False when it's over. */
  private slumping(): boolean {
    const s = this.slump;
    if (!s) return false;
    if (this.lying || (this.world.steps - s.since) / 60 > SLUMPS) {
      this.slump = null;
      return false;
    }
    const t = this.parts[0]!.body.translation();
    const r = this.reach;
    for (const p of this.parts) {
      const at = p.body.translation();
      const [x, y, z] = [at.x - t.x + r.x, at.y - t.y + r.y, at.z - t.z + r.z];
      if (y < 0.05) continue;
      const [vx, vy, vz] = [-s.z * y, s.z * x - s.x * z, s.x * y];
      const v = p.body.linvel();
      const short = 1 - (v.x * vx + v.y * vy + v.z * vz) / (vx * vx + vy * vy + vz * vz);
      if (short > 0) p.body.setLinvel({ x: v.x + vx * short, y: v.y + vy * short, z: v.z + vz * short }, true);
    }
    return true;
  }

  /** Only just begun to fall. */
  get fresh(): boolean {
    return (this.world.steps - this.born) / 60 < FRESH_SECONDS;
  }

  /** Given up for a body laid down (GameView.dropTier): the skeleton root back where it was at death. Returns where the hips are. */
  letGo(): Vec3 {
    const at = this.pelvis.getAbsolutePosition().clone();
    this.dispose();
    this.rootJoint.position.copyFrom(this.root0);
    this.rootJoint.computeWorldMatrix(true);
    return { x: at.x, y: at.y, z: at.z };
  }

  /**
   * Pose the skeleton from the bodies (parents before children). Call every
   * frame after the physics step. Returns true when the ragdoll has just
   * frozen (it rested, or ran out of time): the caller then stops the pose.
   */
  update(): boolean {
    if (this.frozen) return false;
    for (const part of this.parts) {
      const r = part.body.rotation();
      const now = TMP.now.set(r.x, r.y, r.z, r.w);
      const delta = now.multiplyToRef(part.body0Inv, TMP.delta);
      this.space.setRot(part.bone, this.carried(delta).multiply(part.bone0), 1);
      if (part.bone === this.pelvis) {
        const t = part.body.translation();
        const at = new Vector3(this.pelvisLocal.x, this.pelvisLocal.y, this.pelvisLocal.z).applyRotationQuaternion(now).add(new Vector3(t.x, t.y, t.z));
        // The pelvis hangs off the skeleton root, whose local space is the skeleton space. Move the root
        // itself, pelvis and all: some skins weigh a few vertices to the root, which would otherwise stay
        // where the body fell from and stretch after it.
        const move = this.space.point(at).subtract(this.pelvis0);
        this.rootJoint.position.copyFrom(this.root0.add(Vector3.TransformNormal(move, this.rootLinear)));
        this.pelvis.position.copyFrom(this.pelvis0);
        this.rootJoint.computeWorldMatrix(true);
        this.pelvis.computeWorldMatrix(true);
      }
    }
    const age = (this.world.steps - this.born) / 60;
    // Settle faster: once the first tumble is over and the body has slowed, damping goes up so it comes to rest sooner.
    const torso = this.parts[0]?.body.linvel();
    const speed = torso ? Math.hypot(torso.x, torso.y, torso.z) : 0;
    // Slow is only "at rest" on something: at the top of a jump pad's arc a body barely moves for a moment, and it
    // must fall on, not take the settle damping (a slow drift down) or freeze in mid-air. The ray only when slow.
    if (!this.settled && age > FRESH_SECONDS && speed < SLOWED && this.grounded) {
      this.settled = true;
      for (const p of this.parts) {
        p.body.setLinearDamping(3);
        p.body.setAngularDamping(7);
      }
    } else if (this.settled && speed > 1.6) {
      // Picking up speed again (it slowed at the top of a slope and went on down it): fresh-fall damping, so the
      // hill carries it rather than the damping holding it halfway.
      this.settled = false;
      for (const p of this.parts) {
        p.body.setLinearDamping(0.6);
        p.body.setAngularDamping(1.6);
      }
    }
    // One that came down sitting tips over, its hips hardly moving: that isn't lying still. (Its trunk, not its limbs: an
    // arm may swing on.)
    const tipping =
      !this.lying &&
      this.parts.some((p) => {
        const w = p.body.angvel();
        return !p.seg.side && Math.hypot(w.x, w.y, w.z) > TIPPING;
      });
    // Its time runs out only once it has slowed: a body still tumbling down a slope rolls on (to maxSeconds at most).
    const still = speed < RAGDOLL_BUDGET.stillSpeed && this.grounded && !tipping;
    // Landed and lying still a moment: it is down, frozen now (the limbs have stopped too: none faster than a crawl).
    const resting = this.settled && !tipping && speed < RAGDOLL_BUDGET.restSpeed && this.parts.every((p) => {
      const v = p.body.linvel();
      return Math.hypot(v.x, v.y, v.z) < RAGDOLL_BUDGET.restSpeed * 2;
    });
    if (!resting) this.restSince = -1;
    else if (this.restSince < 0) this.restSince = this.world.steps;
    const rested = this.restSince >= 0 && (this.world.steps - this.restSince) / 60 >= RAGDOLL_BUDGET.restSeconds;
    const time = this.tier === 'full' ? RAGDOLL_BUDGET.fullSeconds : RAGDOLL_BUDGET.cheapSeconds;
    const over = age > RAGDOLL_BUDGET.maxSeconds;
    const stop = over || rested || (age > time && still) || this.parts.every((p) => p.body.isSleeping());
    // One that sits up by itself slumps over, and doesn't wait for its arms to hang still.
    if (this.tier === 'full' && !over && (this.slumping() || (this.settled && (this.sits() || stop) && this.slumpOver()))) return false;
    if (stop) {
      this.lie();
      return true;
    }
    if (this.tier === 'cheap' && this.settled) {
      if (this.laidAt >= 0) this.layLimbs(1 - Math.exp((-LAY_RATE * (this.world.steps - this.laidAt)) / 60));
      this.laidAt = this.world.steps;
    }
    return false;
  }

  /** Down for good: a cheap body's limbs on the floor, then frozen. */
  lie(): void {
    if (this.frozen) return;
    if (this.tier === 'cheap') this.layLimbs(1);
    this.freeze();
  }

  /** Whether `body` is one of this ragdoll's capsules. */
  owns(body: unknown): boolean {
    return this.parts.some((p) => p.body === body);
  }

  /**
   * A round (or a blast) knocked the body about: it gets its time again, counted from now, and its
   * damping goes back to a fresh fall's, so it tumbles and settles limp instead of freezing mid-air
   * when the time it had from its death runs out.
   */
  kick(): void {
    if (this.frozen) return;
    this.born = this.world.steps;
    this.settled = false;
    this.slump = null;
    this.slumped = 0;
    this.restSince = -1;
    for (const p of this.parts) {
      p.body.setLinearDamping(0.6);
      p.body.setAngularDamping(1.6);
      p.body.wakeUp();
    }
  }

  /** A wave (the Repulsion Cannon's) pushes the whole body: every capsule gains `v`, and the body gets its time again. */
  shove(v: Vec3): void {
    if (this.frozen) return;
    this.kick();
    for (const p of this.parts) {
      const now = p.body.linvel();
      p.body.setLinvel({ x: now.x + v.x, y: now.y + v.y, z: now.z + v.z }, true);
    }
  }

  /** Stop simulating: the bodies go back to the pool; the bones keep the pose they have. */
  freeze(): void {
    if (this.frozen) return;
    this.frozen = true;
    for (const j of this.joints) this.world.removeJoint(j);
    this.joints.length = 0;
    for (const p of this.parts) this.world.parkRagdollBody(p.key, p.body);
  }

  /** Every part has come to rest (or it is frozen): no need to re-pose the skeleton. */
  get resting(): boolean {
    return this.frozen || this.parts.every((p) => p.body.isSleeping());
  }

  dispose(): void {
    this.freeze();
    this.parts.length = 0;
  }
}

/**
 * A body laid down with no simulation (a death out of view): it takes the
 * death's final pose on the ground, along the hit, and freezes once the pose
 * has been drawn (a couple of frames). Costs nothing after that.
 */
export class PosedBody {
  readonly tier = 'posed' as const;
  readonly bodies = 0;
  readonly resting = true;
  readonly velocity: Vec3 = { x: 0, y: 0, z: 0 };
  frozen = false;
  private frames = 0;

  update(): boolean {
    if (this.frozen || ++this.frames < 3) return false;
    this.frozen = true;
    return true;
  }

  freeze(): void {
    this.frozen = true;
  }

  dispose(): void {}
}

/** A dead body: a ragdoll (full or cheap) or one laid down. */
export type DeadBody = Ragdoll | PosedBody;

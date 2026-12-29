import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { CharacterInstance } from '../content/characters.ts';
import { SkeletonSpace } from '../game/characterAnimator.ts';
import { freshWorld } from '../game/freshWorld.ts';
import { shareWristTwist } from '../game/standLegs.ts';

/**
 * The menu's figure stands on its floor (owner, 28 Dec 2026: the feet dangled). The standing clips are a rifleman's, made for other
 * proportions: one foot before the other, the toes pointing down, the soles up to 6 cm over the floor or 4 cm under it, and a body that hovers
 * in play hung over it. Here both feet keep flat soles, as the body was bound, and stand at ease (owner, 29 Dec 2026: with the boots side by
 * side a figure stood to attention): room between the feet, the left a little ahead, the toes a little out, the body more over the right leg.
 * The hips, all above them and what the hands hold move as the clips have them, a little higher, and the knees follow. Matches don't use this.
 */

type Side = 'l' | 'r';

interface Leg {
  thigh: TransformNode;
  calf: TransformNode;
  foot: TransformNode;
  ball: TransformNode;
  /** As the body was bound, in the skeleton's space: hip, knee and ankle (this one with the sole on the floor), and the joints' turns. */
  hip: Vector3;
  knee: Vector3;
  ankle: Vector3;
  /** From the knee to the ankle, bound. */
  shin: Vector3;
  turns: [thigh: Quaternion, calf: Quaternion, foot: Quaternion];
  toes: Quaternion;
  /** The calf's turn on the thigh and the foot's on the calf, bound. */
  rests: [calf: Quaternion, foot: Quaternion] | null;
  /** Where its knee points, in the skeleton's space: over the toes. */
  ahead: Vector3;
}

/** A leg stretches to this share of its length: a knee quite straight looks locked. */
const REACH = 0.985;
/** At ease, in shares of a leg's length: how far the left foot is ahead of the hips and the right behind them, and the room between the boots. */
const STEP = { l: 0.13, r: -0.08 };
const ROOM = 0.13;
/** The left foot makes this share of the room, so the body stands more over the right leg. */
const FREE = 0.65;
/** How far (rad) the toes turn out. */
const TOES_OUT = { l: 0.24, r: 0.14 };
/** The most a foot made with its toes far out is turned in (rad). */
const MOST_IN = 0.9;
/** Boots drawn with their toes far further out than their bones say: how far (rad), and the room the toes need once turned in (share of a leg). */
const SPLAYED: Readonly<Record<string, { out: number; room: number }>> = { 'core.frostvalkyrie': { out: 0.55, room: 0.14 } };
/** Some bodies were bound with one foot up to this much (m) higher than the other. */
const EVEN = 0.05;

/**
 * Models made with their left foot on its outer edge (owner, 29 Dec 2026: the T-350's ankle), and how far (rad) it is turned in to lie flat:
 * measured on all 238 looks with feet, each left foot laid over its right one's mirror image. The T-350's other four looks are straight.
 */
const CROOKED: Readonly<Record<string, number>> = { 'core.t350': 0.32, 'core.t350_disco': 0.67 };

const up = Vector3.UpReadOnly;

/**
 * How high (m) the lowest point of each foot is over the origin's floor, as the body stands now, and how much room (m) is between the two
 * boots along `across` (from the left to the right, in the world); null: it has no feet.
 */
function soles(ch: Pick<CharacterInstance, 'meshes'>, across: Vector3): (Record<Side, number> & { room: number }) | null {
  const low = { l: Infinity, r: Infinity };
  const inner = { l: -Infinity, r: Infinity };
  const [at, y] = [new Vector3(), new Vector3()];
  for (const m of ch.meshes) {
    const bones = m.skeleton?.bones;
    const [points, of, share] = [VertexBuffer.PositionKind, VertexBuffer.MatricesIndicesKind, VertexBuffer.MatricesWeightsKind].map((k) => m.getVerticesData(k));
    if (!bones || !points || !of || !share || !m.isEnabled() || /_lod/.test(m.name)) continue;
    // Which foot a bone's skin is on (some bodies' soles hang on the shin), and what brings a vertex of it into the world.
    const parts = bones.map((b) => {
      const joint = b.getTransformNode();
      return { side: /^(?:foot|ball|calf)\w*_([lr])$/.exec(joint?.name ?? '')?.[1] as Side | undefined, boot: /^(?:foot|ball)/.test(joint?.name ?? ''), world: joint ? b.getAbsoluteInverseBindMatrix().multiply(freshWorld(joint)) : null };
    });
    for (let v = 0; v < points.length / 3; v++) {
      let most = v * 4;
      for (let k = most + 1; k < v * 4 + 4; k++) if (share[k]! > share[most]!) most = k;
      const side = parts[of[most]!]?.side;
      if (!side) continue;
      let [high, along] = [0, 0];
      at.set(points[v * 3]!, points[v * 3 + 1]!, points[v * 3 + 2]!);
      for (let k = v * 4; k < v * 4 + 4; k++) {
        const { world } = parts[of[k]!] ?? {};
        if (!world || !(share[k]! > 0)) continue;
        Vector3.TransformCoordinatesToRef(at, world, y);
        high += y.y * share[k]!;
        along += Vector3.Dot(y, across) * share[k]!;
      }
      low[side] = Math.min(low[side], high);
      if (!parts[of[most]!]!.boot) continue;
      inner[side] = side === 'l' ? Math.max(inner.l, along) : Math.min(inner.r, along);
    }
  }
  if (!Number.isFinite(low.l + low.r)) return null;
  // (Higher than that: its sole hangs on some other joint, Brickman's on the other foot's. Bound, both stand on one floor.)
  const floor = Math.min(low.l, low.r);
  const room = Number.isFinite(inner.r - inner.l) ? inner.r - inner.l : 0;
  return Math.abs(low.l - low.r) > EVEN ? { l: floor, r: floor, room } : { ...low, room };
}

/** The way from one place to another. */
const way = (from: Vector3, to: Vector3) => to.subtract(from);

/** `turn` and then the least turn that takes the way `from` to the way `to`. */
function turned(turn: Quaternion, from: Vector3, to: Vector3): Quaternion {
  const q = new Quaternion();
  Quaternion.FromUnitVectorsToRef(from.normalizeToNew(), to.normalizeToNew(), q);
  return q.multiplyInPlace(turn);
}

/** Straight up in the skeleton's space, as long as a metre is there. */
const metre = (space: SkeletonSpace) => space.point(up).subtractInPlace(space.point(Vector3.ZeroReadOnly));

/** Both legs as the body stands now, their soles on the floor (`ahead`: the way of each foot's toes); null: it lacks a joint. */
function bodyLegs(ch: CharacterInstance, space: SkeletonSpace, high: Vector3, low: Record<Side, number>): Leg[] | null {
  const legs: Leg[] = [];
  for (const side of ['l', 'r'] as const) {
    const [thigh, calf, foot, ball] = ['thigh', 'calf', 'foot', 'ball'].map((n) => ch.joints.get(`${n}_${side}`));
    if (!thigh || !calf?.rotationQuaternion || !foot?.rotationQuaternion || !ball?.rotationQuaternion) return null;
    const [hip, knee, ankle, toe] = [thigh, calf, foot, ball].map((n) => space.pos(n)) as [Vector3, Vector3, Vector3, Vector3];
    legs.push({
      thigh, calf, foot, ball, hip, knee,
      ankle: ankle.subtract(high.scale(low[side])),
      shin: way(knee, ankle),
      turns: [space.rot(thigh), space.rot(calf), space.rot(foot)],
      toes: ball.rotationQuaternion.clone(),
      rests: [calf.rotationQuaternion.clone(), foot.rotationQuaternion.clone()],
      ahead: way(ankle, toe),
    });
  }
  return legs;
}

/**
 * Puts a body on its feet, from its first pose on (call it before its animator is made: the body still stands as it was bound). One that
 * hovers in play stands here like everyone else; one without feet (a sheet, a wheel, a ball of snow) moves as it does in play.
 */
export function plantFeet(scene: Scene, ch: CharacterInstance): void {
  const [root, left, right] = ['root', 'thigh_l', 'thigh_r'].map((n) => ch.joints.get(n));
  if (ch.locomotion === 'roll' || !root || !left || !right) return;
  const across = way(freshWorld(left).getTranslation(), freshWorld(right).getTranslation()).normalize();
  const space = new SkeletonSpace(root);
  const high = metre(space);
  // (A crooked foot is straightened while the body is measured; the animator then finds the body as it was bound.)
  const [crooked, bound] = [CROOKED[ch.look ?? ''], ch.joints.get('foot_l')?.rotationQuaternion?.clone()];
  if (crooked && bound) {
    const foot = ch.joints.get('foot_l')!;
    const turn = turned(space.rot(foot), high, space.point(across.scale(Math.sin(crooked)).addInPlace(up.scale(Math.cos(crooked)))).subtractInPlace(space.point(Vector3.ZeroReadOnly)));
    space.setRot(foot, turn, 1);
  }
  const low = soles(ch, across);
  const legs = low && bodyLegs(ch, space, high, low);
  if (crooked && bound) {
    ch.joints.get('foot_l')!.rotationQuaternion!.copyFrom(bound);
    freshWorld(ch.joints.get('foot_l')!);
  }
  if (!low || !legs) return;
  // The knees bend the way the body faces: across its hips, to the toes' side.
  const ahead = Vector3.Cross(high, way(legs[0]!.hip, legs[1]!.hip)).normalize();
  if (Vector3.Dot(ahead, legs[0]!.ahead.add(legs[1]!.ahead)) < 0) ahead.scaleInPlace(-1);
  // At ease: worked out once, for this body's legs and boots.
  const long = Math.min(...legs.map(reachOf));
  const sideways = way(legs[0]!.hip, legs[1]!.hip);
  sideways.subtractInPlace(ahead.scale(Vector3.Dot(sideways, ahead))).normalize();
  const splayed = SPLAYED[ch.look ?? ''];
  const wider = Math.max(0, ROOM * long - low.room * high.length()) + (splayed?.room ?? 0) * long;
  legs.forEach((l, i) => {
    // (Boots drawn splayed are straightened at the ankle itself: her greaves are drawn straight, and the whole leg turned in brings the boots together.)
    if (splayed) l.rests = null;
    l.ankle.addInPlace(ahead.scale(STEP[i ? 'r' : 'l'] * long)).addInPlace(sideways.scale(wider * (i ? 1 - FREE : -FREE)));
    const out = sideways.scale(i ? 1 : -1);
    const to = (angle: number) => ahead.scale(Math.cos(angle)).addInPlace(out.scale(Math.sin(angle)));
    // About the vertical alone: the sole stays flat. (One made with its toes far out is turned in.)
    const made = splayed?.out ?? Math.atan2(Vector3.Dot(l.ahead, out), Vector3.Dot(l.ahead, ahead));
    const turn = Math.max(-MOST_IN, Math.min(TOES_OUT[i ? 'r' : 'l'], TOES_OUT[i ? 'r' : 'l'] - made));
    const q = new Quaternion();
    Quaternion.FromUnitVectorsToRef(ahead, to(turn), q);
    l.turns[2] = q.multiply(l.turns[2]);
    l.ahead = to(TOES_OUT[i ? 'r' : 'l']);
  });
  delete ch.locomotion;
  delete ch.hover;
  delete ch.hoverPose;

  // The clips' own legs come back before the next pose: the animator goes on from them as if nothing had happened.
  const before: (() => void)[] = [];
  const back = scene.onBeforeAnimationsObservable.add(() => {
    for (const undo of before.splice(0)) undo();
  });
  // (Right before the picture: after the animator's own work on the pose, whichever was made first.)
  const put = scene.onBeforeRenderObservable.add(() => {
    if (before.length) return;
    const [y, turns] = [ch.root.position.y, legs.flatMap((l) => [l.thigh, l.calf, l.foot, l.ball]).map((j) => [j, j.rotationQuaternion!.clone()] as const)];
    before.push(() => {
      ch.root.position.y = y;
      for (const [j, turn] of turns) j.rotationQuaternion!.copyFrom(turn);
    });
    // (The figure itself goes up, not its hips: a gun in its hands hangs on it.)
    ch.root.position.y += stand(new SkeletonSpace(root), legs) / ((ch.root.parent as TransformNode | null)?.absoluteScaling.y || 1);
  });
  ch.root.onDisposeObservable.addOnce(() => {
    scene.onBeforeAnimationsObservable.remove(back);
    scene.onBeforeRenderObservable.remove(put);
  });
}

/** A leg's length. */
const reachOf = (l: Leg) => Vector3.Distance(l.hip, l.knee) + l.shin.length();

/** Sets the legs for a body that comes up by the height (m) it gives back: as high as both legs reach. */
function stand(space: SkeletonSpace, legs: readonly Leg[]): number {
  const high = metre(space);
  const size = high.length();
  high.scaleInPlace(1 / size);
  let lift = Infinity;
  for (const l of legs) {
    const to = way(space.pos(l.thigh), l.ankle);
    const drop = -Vector3.Dot(to, high);
    const long = reachOf(l) * REACH;
    lift = Math.min(lift, Math.sqrt(Math.max(0, long * long - to.lengthSquared() + drop * drop)) - drop);
  }
  const down = high.scale(lift);
  for (const l of legs) {
    const hip = space.pos(l.thigh);
    const [thigh, shin] = [Vector3.Distance(l.hip, l.knee), l.shin.length()];
    const to = way(hip, l.ankle).subtractInPlace(down);
    const far = Math.min(to.length(), (thigh + shin) * 0.9999);
    to.normalize();
    const bend = l.ahead.subtract(to.scale(Vector3.Dot(l.ahead, to))).normalize();
    const cos = Math.min(1, (thigh * thigh + far * far - shin * shin) / (2 * thigh * far));
    const knee = to.scale(thigh * cos).addInPlace(bend.scaleInPlace(thigh * Math.sqrt(1 - cos * cos)));
    space.setRot(l.thigh, turned(l.turns[0], way(l.hip, l.knee), knee), 1);
    space.setRot(l.calf, turned(l.turns[1], l.shin, to.scale(far).subtractInPlace(knee)), 1);
    space.setRot(l.foot, l.turns[2], 1);
    // The whole leg turns out with its toes, not the ankle alone: that wrings the shin (docs/CHARACTER_LIMBS.md, "Wrung shins"). No joint moves.
    if (l.rests) {
      shareWristTwist(l.calf, l.foot, l.rests[1], 1);
      shareWristTwist(l.thigh, l.calf, l.rests[0], 1);
    }
    l.ball.rotationQuaternion!.copyFrom(l.toes);
  }
  return lift / size;
}

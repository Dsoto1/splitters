import { ModelLibrary } from '../content/models.ts';
import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { THROWABLE_DEFS, deployBoxes, deployExtent, weaponByCode, type CoverSnapshot, type DeployBox, type PhysicsWorld, type Vec3 } from '@tiletrigger/shared';
import { cloudReady } from './cloudShadows.ts';
import { FoamWall, foamKit } from './foamWall.ts';

/** Use within this of your planted shield's foot takes it back (sim/match.ts TAKE_REACH, a little less: never a prompt Use won't answer). */
const COVER_TAKE_REACH = 1.7;

interface ClientCover {
  node: TransformNode;
  bodies: ReturnType<PhysicsWorld['createBox']>[];
  pos: Vec3;
  yaw: number;
  /** Half its height (m). */
  hy: number;
  /** A planted weapon's code and its planter's slot (sandbags: none). */
  kind?: number;
  owner?: number;
  /** What a weapon shot: foam. */
  foam?: FoamWall;
}

/**
 * A cover kind's boxes and model: sandbags (kind 0: one box) or a planted weapon's `deploy` (the Riot Shield: a tall
 * middle and two lower wings) or what a weapon shot (its projectile's `cover`: the Barrier Foam Cannon's one box; drawn by
 * foamWall.ts). `half` is the overall extent (the model is stretched to fill it); `stretch` says to fill
 * it on each axis (a planted model), else evenly (the sandbag wall, built to its size).
 */
export function coverShape(kind: number | undefined): { boxes: readonly DeployBox[]; half: readonly [number, number, number]; model?: string; stretch: boolean; foam?: true } {
  const deploy = kind ? weaponByCode(kind)?.deploy : undefined;
  if (deploy) {
    const e = deployExtent(deploy.boxes);
    return { boxes: deploy.boxes, half: [e.halfX, e.height / 2, e.halfZ], model: deploy.model, stretch: true };
  }
  const shot = kind ? weaponByCode(kind)?.projectile?.cover : undefined;
  if (shot) return { boxes: [{ half: shot.half, at: [0, 0] }], half: shot.half, stretch: false, foam: true };
  const half = THROWABLE_DEFS.sandbag.projectile.cover!.half;
  return { boxes: [{ half: [half[0], half[1], half[2]], at: [0, 0] }], half, model: THROWABLE_DEFS.sandbag.view?.cover, stretch: false };
}

/**
 * Deployed cover as the client knows it (sandbag walls and planted shields): its model
 * and a box in the prediction physics so walking into one predicts the same
 * as on the server. Cover that vanishes from the snapshot breaks into debris,
 * unless its planter took it back (the `plant` event: `taken`).
 */
export class CoverState {
  private readonly covers = new Map<number, ClientCover>();
  private readonly takenIds = new Set<number>();
  private readonly warmed = new Set<string>();
  private material: StandardMaterial | null = null;
  /** Nothing heard yet: what the first snapshot has stood before you came. */
  private first = true;

  constructor(
    private readonly scene: Scene,
    private readonly physics: PhysicsWorld,
    /** Something comes off (a whole cover breaking, foam's or not, or the crumbs of a foam cell), or foam sets (`set`). */
    private readonly broke: (at: Vec3, what: 'cover' | 'foam' | 'crumbs' | 'set') => void,
    private readonly models?: ModelLibrary,
  ) {}

  apply(list: readonly CoverSnapshot[] | undefined): void {
    const seen = new Set<number>();
    let changed = false;
    let set = false;
    for (const [id, x, y, z, yaw, percent, kind, owner] of list ?? []) {
      seen.add(id);
      const had = this.covers.get(id);
      if (had) {
        for (const at of had.foam?.damaged(percent) ?? []) this.broke(at, 'crumbs');
        continue;
      }
      const pos = { x, y, z };
      const shape = coverShape(kind);
      const bodies = deployBoxes(shape.boxes, pos, yaw).map((p) => this.physics.createBox(p.centre, p.half, yaw));
      const node = shape.foam ? this.stand(id, pos, yaw) : this.build(id, pos, yaw, shape);
      const foam = shape.foam && new FoamWall(this.scene, id, node, shape.half, percent, !this.first);
      set ||= !!foam;
      if (foam && !this.first) this.broke({ x, y: y + shape.half[1], z }, 'set');
      this.covers.set(id, { node, bodies, pos, yaw, hy: shape.half[1], kind, owner, ...(foam ? { foam } : {}) });
      changed = true;
    }
    for (const [id, c] of this.covers) {
      if (seen.has(id)) continue;
      for (const b of c.bodies) this.physics.removeCollider(b);
      this.covers.delete(id);
      changed = true;
      // Foam gone in the very snapshot another stands in: it made room (its owner's oldest), nobody shot it down.
      if (c.foam && set) {
        c.foam.slump();
        continue;
      }
      c.node.dispose();
      if (!this.takenIds.delete(id)) this.broke({ x: c.pos.x, y: c.pos.y + c.hy, z: c.pos.z }, c.foam ? 'foam' : 'cover');
    }
    this.first = false;
    if (changed) this.physics.commit();
  }

  /** Whether a round that stopped at `p` stopped in foam. */
  foamAt(p: Vec3): boolean {
    for (const c of this.covers.values()) {
      if (!c.foam) continue;
      const half = coverShape(c.kind).half;
      const dx = p.x - c.pos.x;
      const dz = p.z - c.pos.z;
      const sin = Math.sin(c.yaw);
      const cos = Math.cos(c.yaw);
      // (A few centimetres past its faces: where a round stopped is sent rounded.)
      if (Math.abs(dx * cos - dz * sin) < half[0] + 0.05 && Math.abs(dx * sin + dz * cos) < half[2] + 0.05 && p.y > c.pos.y - 0.05 && p.y < c.pos.y + half[1] * 2 + 0.05) return true;
    }
    return false;
  }

  /** Your own planted shield within reach of `feet` (Use takes it back: the server's rule, Match.takeShield). */
  mineInReach(slot: number, feet: Vec3): { kind: number } | null {
    for (const c of this.covers.values()) {
      if (c.owner === slot && c.kind && Math.hypot(c.pos.x - feet.x, c.pos.z - feet.z) < COVER_TAKE_REACH && Math.abs(c.pos.y - feet.y) < 1.2) return { kind: c.kind };
    }
    return null;
  }

  /** Load a planted model ahead (the local player carries a shield that plants), once. */
  warm(model: string): void {
    if (!this.models || this.warmed.has(model)) return;
    this.warmed.add(model);
    void this.models.load(model, true).catch(() => this.warmed.delete(model));
  }

  /** Have the foam's shapes and surfaces ready (a map with the cannon on it; somebody who carries it). */
  warmFoam(): void {
    foamKit(this.scene);
  }

  /** Cover `id` was taken back by its planter (the `plant` event): it goes without breaking. */
  taken(id: number): void {
    this.takenIds.add(id);
  }

  private stand(id: number, pos: Vec3, yaw: number): TransformNode {
    const node = new TransformNode(`cover_${id}`, this.scene);
    node.position.set(pos.x, pos.y, pos.z);
    node.rotation.y = yaw;
    return node;
  }

  /** Its model filling the collision box (without one, or when it can't be fetched: rows of bags). */
  private build(id: number, pos: Vec3, yaw: number, shape: ReturnType<typeof coverShape>): TransformNode {
    const node = this.stand(id, pos, yaw);
    const [hx, hy, hz] = shape.half;
    const wall = shape.model;
    if (wall && this.models) {
      // The owner's sandbag wall model fills the collision box (built to its size: content/guns.json); a planted
      // shield's model is stretched to fill its boxes' extent (measured unparented, square to the axes; its glass and
      // lit lines as built).
      void this.models.instantiate(wall, `coverwall_${id}`).then((m) => {
        if (node.isDisposed()) return m.dispose();
        if (shape.stretch) fitToBox(m, hx, hy, hz);
        m.parent = node;
        m.position.y = hy;
      }).catch(() => {
        // The file can't be had (a lost connection): the box stops shots all the same, so the bags in code stand there.
        if (!node.isDisposed()) this.bags(id, node, shape.half);
      });
      return node;
    }
    this.bags(id, node, shape.half);
    return node;
  }

  /** Staggered rows of bags filling the box. */
  private bags(id: number, node: TransformNode, [hx, hy, hz]: readonly [number, number, number]): void {
    this.material ??= sandbagMaterial(this.scene);
    const rows = 3;
    const h = (hy * 2) / rows;
    for (let r = 0; r < rows; r++) {
      const count = r % 2 ? 3 : 4;
      const w = (hx * 2) / count;
      for (let i = 0; i < count; i++) {
        const bag = CreateCapsule(`bag_${id}`, { radius: h * 0.55, height: w * 1.05, tessellation: 8, subdivisions: 1 }, this.scene);
        bag.rotation.z = Math.PI / 2;
        bag.scaling.set(1, 1, (hz * 2) / (h * 1.1));
        bag.position.set(-hx + w * (i + 0.5), h * (r + 0.5), 0);
        bag.material = this.material;
        bag.parent = node;
      }
    }
  }

  dispose(): void {
    for (const c of this.covers.values()) c.node.dispose();
    this.covers.clear();
  }
}

/**
 * Stretch a model (centred on its box) to fill a box of half size hx × hy × hz: across and up to the box, front to back
 * by the across factor (never thinner than the box).
 */
export function fitToBox(m: TransformNode, hx: number, hy: number, hz: number): void {
  const { min, max } = m.getHierarchyBoundingVectors(true);
  const w = (max.x - min.x) / 2;
  const h = (max.y - min.y) / 2;
  const d = (max.z - min.z) / 2;
  if (!(w > 0) || !(h > 0)) return;
  const kx = hx / w;
  m.scaling.x *= kx;
  m.scaling.y *= hy / h;
  m.scaling.z *= d > 0 ? Math.max(kx, Math.min(hz / d, kx * 2)) : kx;
}

/** The sandbags' one material, made with the first cover a match builds (mid-match). Exported for test/cloudReadyModes.test.ts. */
export function sandbagMaterial(scene: Scene): StandardMaterial {
  const m = Object.assign(new StandardMaterial('sandbag', scene), { diffuseColor: Color3.FromHexString('#b39b6b'), specularColor: Color3.Black() });
  cloudReady(m);
  return m;
}

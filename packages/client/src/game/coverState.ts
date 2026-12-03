import { ModelLibrary } from '../content/models.ts';
import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { THROWABLE_DEFS, weaponByCode, type CoverSnapshot, type PhysicsWorld, type Vec3 } from '@tiletrigger/shared';

/** Use within this of your planted shield's foot takes it back (sim/match.ts TAKE_REACH, a little less: never a prompt Use won't answer). */
const COVER_TAKE_REACH = 1.7;

interface ClientCover {
  node: TransformNode;
  body: ReturnType<PhysicsWorld['createBox']>;
  pos: Vec3;
  /** Its box's half height (m). */
  hy: number;
  /** A planted weapon's code and its planter's slot (sandbags: none). */
  kind?: number;
  owner?: number;
}

/** A cover kind's box (half extents, m) and model: sandbags (kind 0) or a planted weapon's `deploy` (the Riot Shield). */
export function coverShape(kind: number | undefined): { half: readonly [number, number, number]; model?: string } {
  const deploy = kind ? weaponByCode(kind)?.deploy : undefined;
  if (deploy) return { half: deploy.half, model: deploy.model };
  return { half: THROWABLE_DEFS.sandbag.projectile.cover!.half, model: THROWABLE_DEFS.sandbag.view?.cover };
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

  constructor(
    private readonly scene: Scene,
    private readonly physics: PhysicsWorld,
    private readonly broke: (at: Vec3) => void,
    private readonly models?: ModelLibrary,
  ) {}

  apply(list: readonly CoverSnapshot[] | undefined): void {
    const seen = new Set<number>();
    let changed = false;
    for (const [id, x, y, z, yaw, , kind, owner] of list ?? []) {
      seen.add(id);
      if (this.covers.has(id)) continue;
      const pos = { x, y, z };
      const shape = coverShape(kind);
      const [hx, hy, hz] = shape.half;
      const body = this.physics.createBox({ x, y: y + hy, z }, { x: hx, y: hy, z: hz }, yaw);
      this.covers.set(id, { node: this.build(id, pos, yaw, shape), body, pos, hy, kind, owner });
      changed = true;
    }
    for (const [id, c] of this.covers) {
      if (seen.has(id)) continue;
      this.physics.removeCollider(c.body);
      c.node.dispose();
      this.covers.delete(id);
      if (!this.takenIds.delete(id)) this.broke({ x: c.pos.x, y: c.pos.y + c.hy, z: c.pos.z });
      changed = true;
    }
    if (changed) this.physics.commit();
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

  /** Cover `id` was taken back by its planter (the `plant` event): it goes without breaking. */
  taken(id: number): void {
    this.takenIds.add(id);
  }

  /** Its model filling the collision box (sandbags without one: two staggered rows of bags). */
  private build(id: number, pos: Vec3, yaw: number, shape: ReturnType<typeof coverShape>): TransformNode {
    this.material ??= Object.assign(new StandardMaterial('sandbag', this.scene), { diffuseColor: Color3.FromHexString('#b39b6b'), specularColor: Color3.Black() });
    const node = new TransformNode(`cover_${id}`, this.scene);
    node.position.set(pos.x, pos.y, pos.z);
    node.rotation.y = yaw;
    const [hx, hy, hz] = shape.half;
    const wall = shape.model;
    if (wall && this.models) {
      // The owner's sandbag wall model fills the collision box (built to its size: content/guns.json); a planted
      // shield's model is scaled to fill its box (its glass and lit lines as built).
      void this.models.instantiate(wall, `coverwall_${id}`).then((m) => {
        if (node.isDisposed()) return m.dispose();
        m.parent = node;
        m.position.y = hy;
        if (shape.model !== THROWABLE_DEFS.sandbag.view?.cover) fitToBox(m, hx, hy);
      });
      return node;
    }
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
    return node;
  }

  dispose(): void {
    for (const c of this.covers.values()) c.node.dispose();
    this.covers.clear();
  }
}

/** Scale a model (centred on its box) evenly so its width and height fill a box of half size hx × hy. */
function fitToBox(m: TransformNode, hx: number, hy: number): void {
  const { min, max } = m.getHierarchyBoundingVectors(true);
  const w = (max.x - min.x) / 2;
  const h = (max.y - min.y) / 2;
  if (!(w > 0) || !(h > 0)) return;
  const k = Math.min(hx / w, hy / h);
  m.scaling.scaleInPlace(k);
}

import type { BarrelPose } from './scenarioState.ts';
import { TICK_DT, walkPush, type PhysicsWorld, type Rot, type Vec3 } from '@tiletrigger/shared';

/** A loose barrel as the newest snapshot has it (ScenarioState). */
export interface BarrelRow {
  pos: Vec3;
  rot: Rot;
  vel: Vec3;
  half: number;
  radius: number;
}

/** Where the barrels are kept (ScenarioState): their newest rows, and their colliders in the prediction physics. */
export interface BarrelRows {
  readonly barrelIds: readonly number[];
  barrelRow(i: number): BarrelRow | null;
  /** Where its newest row has it. */
  barrelStand(i: number): Vec3 | undefined;
  /** Barrels some player's reckoning has moved off their row. */
  readonly barrelsAside: Set<number>;
  standBarrel(i: number, pos: Vec3, rot: Rot): void;
  barrelCollider(i: number): Collider | undefined;
}

type Collider = ReturnType<PhysicsWorld['world']['getCollider']>;

/** People's capsules, which a page keeps for its shots and its own steps, stop no barrel (their group: physics.ts). */
const notBody = (c: Collider): boolean => c.collisionGroups() >>> 16 !== 0x0002;

/** Barrels further than this from the player, each way, aren't looked at (m). */
const NEAR = 3;
/** What it loses of its speed when nobody pushes it (m/s in a second), standing and lying. */
const SLIDE_LOSS = 10;
const ROLL_LOSS = 1;
/** It stops this short of what it meets (m). */
const SKIN = 0.005;
/** Sliding along a wall it is held this far off it (m). */
const OFF = 0.002;
/** Its underside passes this far over the ground it is moved along (m): small steps and the rounding of its row. */
const LIFT = 0.06;

/**
 * A loose barrel gives way to the player who walks into it (docs/PHYSICS_FX.md, "Physics barrels"). The host pushes it
 * along (sim/barrels.ts walkInto); on the page it stood where the last snapshot had it, a wall, until the next one put
 * the player right, thirty times a second. Now each input's step ahead of the host pushes it too, by the host's own
 * rule, from the newest row: along the ground alone, as far as there is room. It tips and rolls only on the host. Kept
 * apart for each player on the screen; the next row starts it again.
 */
export class BarrelGive {
  private readonly given = new Map<number, BarrelRow>();
  /** Where this player last stood as they stepped. */
  readonly feet = { x: 0, z: 0 };

  constructor(
    private readonly rows: BarrelRows,
    private readonly physics: PhysicsWorld,
  ) {}

  /** A new row counts: every barrel back where it says. */
  rewind(): void {
    this.given.clear();
  }

  /** Before this player's step: the barrels where their own reckoning has them. */
  place(): void {
    if (!this.rows.barrelsAside.size && !this.given.size) return;
    for (const i of this.rows.barrelsAside) {
      if (this.given.has(i)) continue;
      const row = this.rows.barrelRow(i);
      if (row) this.rows.standBarrel(i, row.pos, row.rot);
      this.rows.barrelsAside.delete(i);
    }
    for (const [i, b] of this.given) {
      this.rows.standBarrel(i, b.pos, b.rot);
      this.rows.barrelsAside.add(i);
    }
    this.physics.commit();
  }

  /** Where this player's own steps have a barrel, or undefined: they didn't touch it since its newest row. */
  at(i: number): Vec3 | undefined {
    return this.given.get(i)?.pos;
  }

  /** The barrels this player's steps have moved. */
  ids(): Iterable<number> {
    return this.given.keys();
  }

  /** After this player's step: what they walked into moves on. */
  step(feet: Vec3, radius: number, height: number, wish: { x: number; z: number }): void {
    this.feet.x = feet.x;
    this.feet.z = feet.z;
    for (const i of this.rows.barrelIds) {
      let b = this.given.get(i);
      const near = b?.pos ?? this.rows.barrelStand(i);
      if (!near || Math.abs(near.x - feet.x) > NEAR || Math.abs(near.z - feet.z) > NEAR) continue;
      const row = b ?? this.rows.barrelRow(i);
      if (!row) continue;
      const p = walkPush(row, feet, radius, height, wish);
      if (!p && !b && Math.hypot(row.vel.x, row.vel.z) < 0.3) continue;
      if (!b) this.given.set(i, (b = { ...row, vel: { ...row.vel, y: 0 } }));
      if (p) b.vel = { x: b.vel.x + p.dv.x, y: 0, z: b.vel.z + p.dv.z };
      else {
        // Let go of: it slides to a stop on its foot, and rolls on lying down.
        const v = Math.hypot(b.vel.x, b.vel.z);
        const upright = 1 - 2 * (b.rot.x ** 2 + b.rot.z ** 2) > 0.7;
        const keep = v > 1e-3 ? Math.max(0, 1 - ((upright ? SLIDE_LOSS : ROLL_LOSS) * TICK_DT) / v) : 0;
        b.vel = { x: b.vel.x * keep, y: 0, z: b.vel.z * keep };
      }
      this.slide(i, b);
    }
  }

  /** Along the ground at its speed for a tick, sliding along what it meets, as the host's solver has it. */
  private slide(i: number, b: BarrelRow): void {
    const own = this.rows.barrelCollider(i);
    if (!own) return;
    let left = TICK_DT;
    // (A wall, then the corner's other wall.)
    for (let k = 0; k < 3 && left > 1e-5; k++) {
      const v = Math.hypot(b.vel.x, b.vel.z);
      if (v < 1e-3) return;
      const dir = { x: b.vel.x / v, y: 0, z: b.vel.z / v };
      const hit = this.physics.world.castShape({ x: b.pos.x, y: b.pos.y + LIFT, z: b.pos.z }, b.rot, dir, own.shape, 0, v * left + SKIN, false, undefined, undefined, own, undefined, notBody);
      const go = hit ? Math.max(0, Math.min(v * left, hit.time_of_impact - SKIN)) : v * left;
      b.pos = { x: b.pos.x + dir.x * go, y: b.pos.y, z: b.pos.z + dir.z * go };
      left -= go / v;
      if (!hit || left <= 1e-5) return;
      const n = hit.normal1;
      const h = Math.hypot(n.x, n.z);
      // (Something level under it or over it: no further.)
      if (h < 0.3) {
        b.vel = { x: 0, y: 0, z: 0 };
        return;
      }
      // Along the wall, a hair off it (as it rests against one, the next look would find it stuck there).
      const side = (dir.x * n.x + dir.z * n.z > 0 ? -1 : 1) / h;
      const out = { x: n.x * side, z: n.z * side };
      const into = b.vel.x * out.x + b.vel.z * out.z;
      b.vel = { x: b.vel.x - out.x * into, y: 0, z: b.vel.z - out.z * into };
      b.pos = { x: b.pos.x + out.x * OFF, y: b.pos.y, z: b.pos.z + out.z * OFF };
    }
  }
}

/** How fast a drawn barrel moves over to where the player's steps have it, and back (share of the way, 1/s). */
const LEAD_RATE = 18;
/**
 * Toward its pusher and to the side it goes no faster than this on its own (m/s): in the match it tipped over and jammed
 * at a wall, say, which the player's own steps can't know and guess anew with each row. Away from them it isn't held
 * back, or they'd walk into its picture.
 */
const LEAD_EASE = 1.2;

/**
 * Barrels drawn where the player on this screen pushes them, not where the match had them a moment ago (they'd be
 * walking into the picture of it): `poses` (ScenarioState.barrelPoses) are moved over in place. Let go of, a barrel is
 * drawn from its rows again once those have caught up.
 */
export class BarrelLead {
  /** Each barrel's way off its rows, where its rows and the picture had it last, and who pushed it. */
  private readonly leads = new Map<number, { x: number; z: number; base?: Vec3; drawn?: Vec3; by?: { x: number; z: number } }>();

  /** Whether any barrel is drawn off its rows, or should be from now. */
  wanted(gives: readonly (BarrelGive | null)[]): boolean {
    for (const g of gives) if (g) for (const i of g.ids()) if (!this.leads.has(i)) this.leads.set(i, { x: 0, z: 0 });
    return this.leads.size > 0;
  }

  apply(poses: Map<number, BarrelPose>, rows: BarrelRows, gives: readonly (BarrelGive | null)[], dt: number): Map<number, BarrelPose> {
    if (!this.wanted(gives)) return poses;
    const k = 1 - Math.exp(-dt * LEAD_RATE);
    for (const [i, lead] of this.leads) {
      const row = rows.barrelRow(i);
      if (!row) {
        this.leads.delete(i);
        continue;
      }
      let own: Vec3 | undefined;
      for (const g of gives) {
        const at = own ? undefined : g?.at(i);
        if (!at) continue;
        own = at;
        lead.by = g!.feet;
      }
      const pose = poses.get(i);
      const base = pose?.pos ?? row.pos;
      const to = own ?? row.pos;
      lead.x += (to.x - base.x - lead.x) * k;
      lead.z += (to.z - base.z - lead.z) * k;
      if (lead.drawn && lead.base && lead.by) {
        // Away from the pusher at once; toward them and to the side as its rows take it, or at LEAD_EASE.
        const d = Math.hypot(lead.drawn.x - lead.by.x, lead.drawn.z - lead.by.z) || 1;
        const out = { x: (lead.drawn.x - lead.by.x) / d, z: (lead.drawn.z - lead.by.z) / d };
        const ease = LEAD_EASE * dt;
        for (const n of [{ x: -out.x, z: -out.z }, { x: out.z, z: -out.x }, { x: -out.z, z: out.x }]) {
          const go = (base.x + lead.x - lead.drawn.x) * n.x + (base.z + lead.z - lead.drawn.z) * n.z;
          const over = go - Math.max(ease, (base.x - lead.base.x) * n.x + (base.z - lead.base.z) * n.z);
          if (over <= 0) continue;
          lead.x -= n.x * over;
          lead.z -= n.z * over;
        }
      }
      lead.base = { ...base };
      if (!own && Math.hypot(lead.x, lead.z) < 0.01 && Math.hypot(to.x - base.x, to.z - base.z) < 0.01) {
        this.leads.delete(i);
        continue;
      }
      lead.drawn = { x: base.x + lead.x, y: base.y, z: base.z + lead.z };
      poses.set(i, { pos: { ...lead.drawn }, rot: pose?.rot ?? row.rot, lit: pose?.lit ?? false });
    }
    return poses;
  }
}

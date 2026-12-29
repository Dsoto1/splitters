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
  /** Barrels some player's reckoning has moved off their row. */
  readonly barrelsAside: Set<number>;
  standBarrel(i: number, pos: Vec3, rot: Rot): void;
  barrelCollider(i: number): Collider | undefined;
}

type Collider = ReturnType<PhysicsWorld['world']['getCollider']>;

/** People's capsules, which a page keeps for its shots and its own steps, stop no barrel (their group: physics.ts). */
const notBody = (c: Collider): boolean => c.collisionGroups() >>> 16 !== 0x0002;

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
    if (!this.rows.barrelsAside.size) return;
    for (const i of this.rows.barrelsAside) {
      if (this.given.has(i)) continue;
      const row = this.rows.barrelRow(i);
      if (row) this.rows.standBarrel(i, row.pos, row.rot);
      this.rows.barrelsAside.delete(i);
    }
    for (const [i, b] of this.given) this.rows.standBarrel(i, b.pos, b.rot);
    this.physics.commit();
  }

  /** After this player's step: what they walked into moves on. */
  step(feet: Vec3, radius: number, height: number, wish: { x: number; z: number }): void {
    for (const i of this.rows.barrelIds) {
      let b = this.given.get(i);
      const row = b ?? this.rows.barrelRow(i);
      if (!row || Math.abs(row.pos.x - feet.x) > 3 || Math.abs(row.pos.z - feet.z) > 3) continue;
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
      this.rows.barrelsAside.add(i);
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
      if (!hit || go >= v * left + go) return;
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

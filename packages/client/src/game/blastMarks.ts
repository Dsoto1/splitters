import { FX_MAP } from './fxMap.generated.ts';
import { perfOn } from './perfSwitches.ts';
import { seeded } from './splatShapes.ts';
import { storeyOf, type Storey } from './splatStorey.ts';
import type { SurfaceTypeId, WorldBox } from '@tiletrigger/shared';
import type { BLAST_KINDS } from './impactMarks.generated.ts';

/**
 * What a blast leaves behind (owner, 2026-12-05, "Blast pass"; docs/LOOK.md, "Blasts"), all cosmetic on this machine
 * (nothing in the sim):
 * - **a wrapped scorch** sized to the blast on what it went off over (Splats: the ground, a road, a prop's top), and a
 *   smaller one on each wall or prop face within reach of it (rays round it);
 * - **small burning patches** (PatchFires) round an incendiary blast, or one that went off by oil or a fire;
 * - **a smoke plume** rising and drifting with the wind, lit warm from below while its fire lasts (with a light);
 * - **debris** in the struck surface's chip colour, with **dust** puffs of its dust colour;
 * - **a low ring of dust** rolling out, and the plants near it **bending** away as it passes (the environment's wind
 *   shader).
 * Reduce flashing: none of it is bright (the scorch, smoke, debris and dust are dark or dull; the patches and the light
 * are eased in and calmed as burning patches are). The fireball itself is the explosion's (view.ts, capped there).
 */
export interface BlastData {
  scorch: { perRadius: number; min: number; max: number; walls: number; wallReach: number; wallSize: number };
  patches: { incendiary: number; nearOil: number; radius: [number, number]; seconds: [number, number]; spread: number };
  smoke: { seconds: number; puffs: number; life: [number, number]; size: [number, number]; alpha: number; color: string; heat: number };
  debris: { count: number; size: number; speed: number; dust: number };
  ring: { puffs: number; speed: number; life: number; alpha: number; size: [number, number] };
  grass: { reach: number; strength: number };
}

export const BLAST = (FX_MAP as unknown as { blast: BlastData }).blast;

type V3 = { x: number; y: number; z: number };

/** The scorch's size (m across) for a blast of `radius` m. */
export function scorchSize(radius: number, d: BlastData['scorch'] = BLAST.scorch): number {
  return Math.max(d.min, Math.min(d.max, radius * 2 * d.perRadius));
}

/** Directions round a blast to look for walls and props (level, evenly spread, turned by `seed`). */
export function wallProbes(n: number, seed: number): V3[] {
  const turn = seeded(seed)() * Math.PI * 2;
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    out.push({ x: Math.sin(a), y: 0, z: Math.cos(a) });
  }
  return out;
}

/**
 * Where a blast's small burning patches go: `n` spots within `spread` of its radius, none closer than their own size to
 * another, each with its radius and seconds. Seeded by the blast's place, so every machine draws the same.
 */
export function patchSpots(at: { x: number; z: number }, radius: number, n: number, seed: number, d: BlastData['patches'] = BLAST.patches): { x: number; z: number; radius: number; seconds: number }[] {
  const rnd = seeded(seed);
  const out: { x: number; z: number; radius: number; seconds: number }[] = [];
  for (let tries = 0; out.length < n && tries < n * 8; tries++) {
    const a = rnd() * Math.PI * 2;
    const r = radius * d.spread * (0.25 + 0.75 * Math.sqrt(rnd()));
    const pr = d.radius[0] + rnd() * (d.radius[1] - d.radius[0]);
    const p = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r, radius: pr, seconds: d.seconds[0] + rnd() * (d.seconds[1] - d.seconds[0]) };
    if (out.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.radius + p.radius)) continue;
    out.push(p);
  }
  return out;
}

/** How many small burning patches a blast leaves: an incendiary's, or by oil or a fire within reach, else none. */
export function patchCount(incendiary: boolean, byOil: boolean, d: BlastData['patches'] = BLAST.patches): number {
  return incendiary ? d.incendiary : byOil ? d.nearOil : 0;
}

/** What went off: a burst of fragments (a grenade, a charge), a rocket, or a fire (an incendiary, a vehicle, a hot bolt). */
export type BlastKind = (typeof BLAST_KINDS)[number];

/** A face a ray met: what the physics knows of it beside how far and which way it looks. */
export interface StruckFace {
  dist: number;
  normal: V3;
  box?: WorldBox;
  surface?: SurfaceTypeId;
}

/** What the blast marks need from the view. */
export interface BlastHost {
  raycast(from: V3, dir: V3, max: number): StruckFace | null;
  /** The struck surface's chip and dust colours under `at` (null: nothing known). */
  surface(at: V3): { chip: string; dust: string | null; glass: boolean } | null;
  /**
   * `when` optional: skipped when this frame already built a few splats (a wall's scorch; Splats.land); later: laid a picture
   * or a few on when this one's splat time is spent (the ground's: it spreads in under the fireball anyway), giving 0.
   */
  /** `within`: how far up and down a wall's scorch may go (splatStorey.ts), asked if it is laid at all. */
  /** `on`: the face it lies on and what went off, for the mark its surface leaves (bulletMarks.ts); without, the plain scorch. */
  scorch(at: V3, normal: V3, size: number, from: V3, when?: 'optional' | 'later', within?: (() => Storey | null) | null, on?: { face: StruckFace; kind: BlastKind }): number;
  burn(key: string, splat: number, middle: V3, radius: number, from: { x: number; z: number }, seconds: number): void;
  drift(key: string, o: Parameters<import('./patchFire.ts').PatchFires['drift']>[1]): void;
  debris(at: V3, color: string, size: number, count: number, speed: number): void;
  puff(at: V3, color: string, size: number): void;
  grass(x: number, z: number, reach: number, strength: number): void;
  /** Oil or a fire within `reach` of `at`. */
  oilNear(at: V3, reach: number): boolean;
  /** Whether this picture's time for laying marks isn't spent yet (SplatBudget.room). */
  room(): boolean;
}

/**
 * How many of `waiting` burning patches are laid in a picture at least: a sixth of them. One blast's three lie within three
 * pictures, seven blasts' within a dozen, under the fireballs still.
 */
export function patchesNow(waiting: number): number {
  return Math.ceil(waiting / 6);
}

/** One machine's blast marks (the view makes one). */
export class BlastMarks {
  private n = 0;
  /** What the last blast left (tests and pictures). */
  last: { scorch: number; walls: number; patches: number; debris: number } | null = null;
  /** What blasts cost here (JS ms laying their marks; the perf note). */
  readonly stats = { blasts: 0, ms: 0, maxMs: 0 };

  /**
   * Burning patches still to be laid, oldest first. Each is a mark of its own on the ground, the dearest thing a blast
   * leaves, and an incendiary leaves several: a few blasts at once laid a dozen in one picture (EFFECTS-SPIKE,
   * docs/perf/2026-12-29-effects-reuse).
   */
  private readonly patches: (() => void)[] = [];
  private readonly spread = perfOn('patchspread');

  constructor(private readonly host: BlastHost) {}

  /** Every picture, once the marks that waited are laid (Splats.update): the patches that wait, a few of them. */
  update(): void {
    const least = patchesNow(this.patches.length);
    for (let n = 0; this.patches.length && (n < least || this.host.room()); n++) this.patches.shift()!();
  }

  /** The map goes: nothing more is laid. */
  clear(): void {
    this.patches.length = 0;
  }

  blast(at: V3, radius: number, o: { incendiary: boolean; airborne?: boolean; kind?: BlastKind }): void {
    const t0 = performance.now();
    this.lay(at, radius, o);
    const ms = performance.now() - t0;
    this.stats.blasts++;
    this.stats.ms += ms;
    this.stats.maxMs = Math.max(this.stats.maxMs, ms);
  }

  private lay(at: V3, radius: number, o: { incendiary: boolean; airborne?: boolean; kind?: BlastKind }): void {
    const h = this.host;
    const kind = o.kind ?? (o.incendiary ? 'burn' : 'burst');
    const key = `blast${++this.n}`;
    const seed = Math.floor(Math.abs(at.x * 91.3 + at.z * 37.9 + at.y * 5.1) * 100) % 100000;
    // What it went off over: the ground (or a road, a prop's top) within a couple of metres below.
    const down = h.raycast({ x: at.x, y: at.y + 0.3, z: at.z }, { x: 0, y: -1, z: 0 }, 2.5);
    const ground = down ? { x: at.x, y: at.y + 0.3 - down.dist, z: at.z } : null;
    let scorch = 0;
    let walls = 0;
    if (ground && !o.airborne) scorch = h.scorch(ground, down!.normal, scorchSize(radius), at, 'later', null, { face: down!, kind });
    // Walls and props round it: a smaller scorch on each face within reach (at most `walls`).
    const reach = radius * BLAST.scorch.wallReach;
    const mid = { x: at.x, y: (ground?.y ?? at.y) + 0.6, z: at.z };
    for (const d of wallProbes(BLAST.scorch.walls, seed)) {
      const hit = h.raycast(mid, d, reach);
      if (!hit || Math.abs(hit.normal.y) > 0.6) continue;
      const p = { x: mid.x + d.x * hit.dist, y: mid.y, z: mid.z + d.z * hit.dist };
      const near = 1 - hit.dist / Math.max(0.1, reach);
      const size = scorchSize(radius) * BLAST.scorch.wallSize * (0.5 + 0.5 * near);
      if (h.scorch(p, hit.normal, size, at, 'optional', () => storeyOf((f, w, m) => h.raycast(f, w, m), p, hit.normal, size, mid), { face: hit, kind })) walls++;
    }
    // Small burning patches: an incendiary's, or by oil or a fire.
    const n = ground ? patchCount(o.incendiary, h.oilNear(at, radius + 1.5)) : 0;
    const spots = n ? patchSpots(at, radius, n, seed) : [];
    for (const [i, s] of spots.entries()) {
      const lay = () => {
        // (On what is there now: the blast may have broken the floor or the crate under it since.)
        const r = h.raycast({ x: s.x, y: at.y + 1.2, z: s.z }, { x: 0, y: -1, z: 0 }, 3.5);
        if (!r) return;
        const p = { x: s.x, y: at.y + 1.2 - r.dist, z: s.z };
        // (Its flames stand on this splat: both at once.)
        const splat = h.scorch(p, r.normal, s.radius * 3.4, at);
        h.burn(`${key}p${i}`, splat, p, s.radius, { x: at.x, z: at.z }, s.seconds);
      };
      if (this.spread) this.patches.push(lay);
      else lay();
    }
    // The smoke plume, warm from below while its fire lasts; the dust ring rolling out low.
    const base = ground ?? at;
    const sm = BLAST.smoke;
    // Indoors (a roof within 8 m): the plume spreads under it.
    const up = h.raycast({ x: at.x, y: at.y + 0.3, z: at.z }, { x: 0, y: 1, z: 0 }, 8);
    const ceiling = up ? at.y + 0.3 + up.dist : null;
    h.drift(`${key}s`, { kind: 'plume', at: base, radius: Math.max(1, radius * 0.8), seconds: sm.seconds, heat: sm.heat, count: sm.puffs, size: [sm.size[0] * Math.max(0.7, radius / 3), sm.size[1] * Math.max(0.7, radius / 3)], life: sm.life, alpha: sm.alpha, color: sm.color, ceiling });
    const surf = ground ? h.surface(ground) : null;
    const dust = surf?.dust ?? null;
    if (ground && !o.airborne) {
      const rg = BLAST.ring;
      h.drift(`${key}r`, { kind: 'ring', at: ground, radius: Math.max(0.8, radius * 0.6), seconds: rg.life, count: rg.puffs, size: rg.size, life: [rg.life, rg.life], alpha: rg.alpha, color: dust ?? '#8a7f70', speed: rg.speed * Math.min(1.5, Math.max(0.6, radius / 3)) });
      h.grass(at.x, at.z, radius * BLAST.grass.reach, BLAST.grass.strength);
    }
    // Debris of what it struck, and its dust.
    let debris = 0;
    if (ground && surf) {
      const db = BLAST.debris;
      debris = Math.round(db.count * Math.min(1.6, Math.max(0.6, radius / 3)));
      h.debris({ x: ground.x, y: ground.y + 0.15, z: ground.z }, surf.chip, db.size * Math.min(1.4, Math.max(0.6, radius / 3)), debris, db.speed);
      if (dust) {
        const rnd = seeded(seed + 3);
        for (let i = 0; i < db.dust; i++) {
          const a = rnd() * Math.PI * 2;
          const r = radius * 0.4 * rnd();
          h.puff({ x: ground.x + Math.sin(a) * r, y: ground.y + 0.3, z: ground.z + Math.cos(a) * r }, dust, 0.8 + rnd() * radius * 0.3);
        }
      }
    }
    this.last = { scorch, walls, patches: spots.length, debris };
  }
}

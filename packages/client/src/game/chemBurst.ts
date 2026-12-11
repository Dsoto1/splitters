import { FX_MAP } from './fxMap.generated.ts';
import { seeded } from './splatShapes.ts';
import { wallProbes } from './blastMarks.ts';

/**
 * The Goo Gun's and the Acid Blaster's own bursts (owner, 2026-12-02: "give acid and goo their own burst"; docs/LOOK.md,
 * "Goo and acid bursts"), in place of every lobber's orange explosion, drawn with their small splash (view.ts `splash`,
 * content/vfx.json map.splashes) and all cosmetic on this machine (nothing in the sim):
 * - **goo splats pink and sticks**: a pink splat of goo (Splats) on the nearest surface it struck (the ground, a wall, a
 *   prop), smaller ones on the surfaces round it within reach, and pink drops flung out that land as specks; goo's
 *   splats stay longer than other fluids' (map.splats goo `stay`);
 * - **acid bursts green into its gas cloud**: a ring of green gas rolling out from the pop to the cloud's reach as the
 *   cloud itself swells in (arsenalVisuals.ts, toxic), and a few drops of acid that etch small dark green specks.
 * Reduce flashing: none of it is bright (dull splats and gas; the splash itself is calmed in view.ts).
 */
export interface ChemData {
  goo: { color: string; reach: number; size: number; sides: number; side: number; drops: number; speed: number; speck: number };
  acid: { color: string; puffs: number; size: [number, number]; life: [number, number]; alpha: number; swell: number; drops: number; speed: number; speck: number };
}

export const CHEM = (FX_MAP as unknown as { chem: ChemData }).chem;

/** How long a main goo splat counts as already stuck where it lies (ms; goo's splats stay longer than this). */
const STUCK_MS = 8000;

type V3 = { x: number; y: number; z: number };

/** Which burst a weapon's splash makes: by its projectile's look (goo, the acid bubble), else none. */
export type ChemKind = 'goo' | 'acid';
export function chemKindOf(visual: string | undefined | null): ChemKind | null {
  return visual === 'goo' ? 'goo' : visual === 'bubble' ? 'acid' : null;
}

/**
 * How far a toxic cloud has swelled in, `age` s after it burst (0..1): quick at first, settling at its full reach by
 * `swell` s (an ease out), so the gas reads as bursting out of the pop rather than appearing whole.
 */
export function cloudSwell(age: number, swell: number = CHEM.acid.swell): number {
  if (!(swell > 0)) return 1;
  const f = Math.max(0, Math.min(1, age / swell));
  return 0.25 + 0.75 * (1 - (1 - f) * (1 - f));
}

/** Directions to look for surfaces round a burst: straight down first, then level round it, then up a little. */
export function burstProbes(n: number, seed: number): V3[] {
  const out: V3[] = [{ x: 0, y: -1, z: 0 }];
  for (const d of wallProbes(n, seed)) out.push(d);
  // (Up and out a little: the underside of a ledge or a ceiling close above.)
  out.push({ x: 0, y: 1, z: 0 });
  return out;
}

/** What a burst needs from the view. */
export interface ChemHost {
  raycast(from: V3, dir: V3, max: number): { dist: number; normal: V3 } | null;
  /** A splat of `look` (Splats.land); `optional`: skipped when the frame already built a few. Returns its id or 0. */
  splat(look: 'goo' | 'acid', at: V3, normal: V3, size: number, from: V3, optional: boolean): number;
  /** Drops flung from `at` that land as specks of `look` (BloodVisuals.fling). */
  fling(at: V3, color: string, look: 'goo' | 'acid', n: number, speed: number, speck: number, rnd: () => number): number;
  /** A ring of gas rolling out low from `at` (PatchFires.drift 'ring'). */
  gas(key: string, o: { at: V3; radius: number; seconds: number; count: number; size: [number, number]; alpha: number; color: string; speed: number }): void;
}

/**
 * Whether a burst's main splat at `p` (`size` m) can be left out: a fresh one an earlier burst laid lies within half its
 * size (a stream held on one spot sticks once, not a stack of splats each costing a decal build and a place in the cap).
 * `recent`: the main splats laid, oldest first (pruned here past `keepMs`).
 */
export function alreadyStuck(recent: { x: number; y: number; z: number; t: number }[], p: V3, size: number, now: number, keepMs: number): boolean {
  while (recent.length && now - recent[0]!.t > keepMs) recent.shift();
  return recent.some((r) => Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z) < size * 0.5);
}

/** One machine's goo and acid bursts (the view makes one). */
export class ChemBursts {
  private n = 0;
  /** Main goo splats laid lately (alreadyStuck). */
  private readonly stuck: { x: number; y: number; z: number; t: number }[] = [];
  /** What the last burst left (tests and pictures). */
  last: { kind: ChemKind; splats: number; drops: number; gas: boolean } | null = null;
  /** What bursts cost here (JS ms; the perf note) and how many. */
  readonly stats = { goo: 0, acid: 0, ms: 0, maxMs: 0 };

  constructor(private readonly host: ChemHost) {}

  /** A burst of `kind` at `at`, its splash `radius` m (the zone it leaves, if any, is the match's: `cloud` its reach). */
  burst(kind: ChemKind, at: V3, radius: number, cloud = 0): void {
    const t0 = performance.now();
    if (kind === 'goo') this.goo(at, radius);
    else this.acid(at, radius, cloud);
    const ms = performance.now() - t0;
    this.stats[kind]++;
    this.stats.ms += ms;
    this.stats.maxMs = Math.max(this.stats.maxMs, ms);
  }

  private seed(at: V3): number {
    return Math.floor(Math.abs(at.x * 73.1 + at.z * 19.7 + at.y * 7.3) * 100) % 100000;
  }

  /** Goo: the struck surface's pink splat, smaller ones round it, flung drops. */
  private goo(at: V3, radius: number): void {
    const h = this.host;
    const d = CHEM.goo;
    const seed = this.seed(at) + ++this.n;
    const rnd = seeded(seed);
    const reach = Math.max(d.reach, radius);
    // Every surface within reach round it, nearest first: the nearest takes the big splat, a few others smaller ones.
    const hits: { p: V3; normal: V3; dist: number }[] = [];
    for (const dir of burstProbes(Math.max(3, d.sides + 2), seed)) {
      const hit = h.raycast(at, dir, reach);
      if (hit) hits.push({ p: { x: at.x + dir.x * hit.dist, y: at.y + dir.y * hit.dist, z: at.z + dir.z * hit.dist }, normal: hit.normal, dist: hit.dist });
    }
    hits.sort((a, b) => a.dist - b.dist);
    let splats = 0;
    const now = performance.now();
    for (const [i, hit] of hits.slice(0, d.sides + 1).entries()) {
      const near = 1 - hit.dist / reach;
      const size = i === 0 ? d.size * (0.85 + 0.3 * rnd()) : d.side * (0.6 + 0.6 * near) * (0.8 + 0.4 * rnd());
      // (The main one is always laid, unless an earlier burst's already sticks right there; the rest only as the frame allows.)
      if (i === 0 && alreadyStuck(this.stuck, hit.p, size, now, STUCK_MS)) continue;
      if (h.splat('goo', hit.p, hit.normal, size, at, i > 0)) {
        splats++;
        if (i === 0) this.stuck.push({ ...hit.p, t: now });
      }
    }
    const drops = h.fling(at, d.color, 'goo', d.drops, d.speed, d.speck, rnd);
    this.last = { kind: 'goo', splats, drops, gas: false };
  }

  /** Acid: green gas rolling out to the cloud's reach (as the cloud swells in), a few etching drops. */
  private acid(at: V3, radius: number, cloud: number): void {
    const h = this.host;
    const d = CHEM.acid;
    const seed = this.seed(at) + ++this.n;
    const rnd = seeded(seed);
    // Rolling out over what it burst above (within a couple of metres), else where it burst.
    const down = h.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: -1, z: 0 }, 2.5);
    const base = down ? { x: at.x, y: at.y + 0.2 - down.dist, z: at.z } : at;
    const reach = Math.max(radius, cloud || radius);
    h.gas(`chem${this.n}`, { at: base, radius: Math.max(0.6, radius * 0.4), seconds: d.life[1], count: d.puffs, size: [d.size[0] * Math.max(0.8, reach / 3), d.size[1] * Math.max(0.8, reach / 3)], alpha: d.alpha, color: d.color, speed: (reach * 0.9) / Math.max(0.3, d.swell * 1.4) });
    let splats = 0;
    if (down && h.splat('acid', base, down.normal, Math.min(1.2, radius * 0.4), at, true)) splats++;
    const drops = h.fling(at, d.color, 'acid', d.drops, d.speed, d.speck, rnd);
    this.last = { kind: 'acid', splats, drops, gas: true };
  }
}

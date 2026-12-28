import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';

/** A caster that can move (a door, a gate, a lift) joins the cached ones after standing still this many frames. */
export const STILL_FRAMES = 60;

/** A ball round a caster, or round one copy of a shared one (world metres). */
export interface CasterBall {
  x: number;
  y: number;
  z: number;
  r: number;
}

/**
 * The casters that can move (doors, gates, lifts, parked vehicles, batches of breakable props), and which layers of the
 * static shadow cache (shadowCache.ts: a cascade on High, the one box on Medium) have them in their kept depth.
 *
 * Each stop and each start of one drew every static caster of all three cascades again in one frame, wherever on the map it
 * was: about once a second in a full match, 190 to 250 draws more in that frame, most of them for a door somewhere
 * (docs/verify/2026-12-26-stj-capacity/kept-shadow.md). Now:
 *
 * - Only the layers whose square it stands in take part. For the others nothing changed: they have nothing of it.
 * - One that came to rest (STILL_FRAMES) can wait: a layer that hasn't taken it in yet draws it on top, as it did while it
 *   moved, and nothing shows. The cache takes what is `coming` in as it is drawn on top, that alone (`comes`, `taken`;
 *   `?perfoff=shadowadd`: the layer draws every static caster again for it, one layer a frame).
 * - One that moves off, hides or goes must leave the layers that have it: until such a layer is drawn again it shows the
 *   shadow of the old place as well. The cache draws the nearest one at once and the others in the next two frames
 *   (`leaving`), so what is late is a shadow far off, by one or two frames, of a door that has turned a few degrees.
 *
 * Doors of a kind share their parts (scenarioVisuals.ts instanceRigidParts: one mesh, an instance at every doorway, named by
 * `stillCopies`), and one draw draws them all: a layer keeps such a part while none of the copies in its own square moves.
 */
export class StillCasters {
  /** Per layer: the frame since when its depth shows a caster that isn't there any more (0: it doesn't). */
  readonly leaving: number[];
  /** Per layer: something in its square rests now and isn't in its depth yet. */
  readonly coming: boolean[];
  private readonly watched = new Map<AbstractMesh, Watched>();
  private readonly every: number;
  private frame = 1;

  /**
   * `reaches`: does a ball touch the square whose depth layer `layer` keeps? `staysOut`: a caster that must not be taken in
   * after all, asked once it rests (a body that hangs under a character again: shadowCache.ts neverStill).
   */
  constructor(
    private readonly layers: number,
    private readonly reaches: (layer: number, ball: CasterBall) => boolean,
    private readonly staysOut: (m: AbstractMesh) => boolean = () => false,
  ) {
    this.leaving = new Array<number>(layers).fill(0);
    this.coming = new Array<boolean>(layers).fill(false);
    this.every = (1 << layers) - 1;
  }

  /**
   * Is the kept depth of layer `layer` right about `m` as it stands, so that it needn't be drawn on top (without a layer:
   * is every layer's)? Undefined: not watched.
   */
  kept(m: AbstractMesh, layer?: number): boolean | undefined {
    const r = this.watched.get(m);
    if (!r) return undefined;
    return layer === undefined ? r.kept === this.every : (r.kept & (1 << layer)) !== 0;
  }

  /** Does `m` rest in the square of layer `layer` and isn't in its kept depth yet (as of this frame's `watch`)? */
  comes(m: AbstractMesh, layer: number): boolean {
    return ((this.watched.get(m)?.comes ?? 0) & (1 << layer)) !== 0;
  }

  /** Watch `m` from now on, as one that moved just now. */
  add(m: AbstractMesh): void {
    const copies = stillCopies(m) ?? [m];
    const n = copies.length;
    const r: Watched = {
      copies,
      flag: new Array<number>(n).fill(-1),
      at: new Float32Array(16 * n),
      ball: new Float32Array(4 * n),
      shown: new Array<boolean>(n).fill(false),
      since: new Array<number>(n).fill(this.frame),
      depths: new Uint8Array(n),
      busy: copies.map((_, i) => i),
      version: thinVersion(m),
      kept: 0,
      comes: 0,
    };
    for (let i = 0; i < n; i++) this.note(r, i);
    this.watched.set(m, r);
  }

  /** Each frame first, by the squares whose depth the layers keep: what moved, hid, went or came to rest since. */
  watch(): void {
    this.frame++;
    this.coming.fill(false);
    this.watched.forEach(this.look);
  }

  private readonly look = (r: Watched, m: AbstractMesh): void => {
    if (m.isDisposed()) {
      for (let i = 0; i < r.copies.length; i++) this.leaves(r, i);
      this.watched.delete(m);
      return;
    }
    // A batch whose copies changed (a prop broken, back at a new round, or at another level of detail) moved too.
    const version = thinVersion(m);
    const changed = version !== r.version;
    r.version = version;
    r.comes = 0;
    for (let i = 0; i < r.copies.length; i++) if (changed || this.moved(r, i)) this.change(r, i);
    if (r.busy.length) {
      let n = 0;
      for (const i of r.busy) if (this.frame - r.since[i]! < STILL_FRAMES) r.busy[n++] = i;
      if (n < r.busy.length) r.busy.length = n;
    }
    if (r.kept !== this.every && !this.rests(m, r)) this.watched.delete(m);
  };

  /** Layer `layer` draws its static casters this frame, into the square it has now: it takes in what rests there. */
  take(layer: number): void {
    const bit = 1 << layer;
    this.leaving[layer] = 0;
    this.coming[layer] = false;
    for (const r of this.watched.values()) {
      r.comes &= ~bit;
      const keep = !this.busyIn(r, layer);
      r.kept = keep ? r.kept | bit : r.kept & ~bit;
      for (let i = 0; i < r.copies.length; i++) r.depths[i] = keep && this.inside(r, i, layer) ? r.depths[i]! | bit : r.depths[i]! & ~bit;
    }
  }

  /** Layer `layer`'s kept depth has taken in what `comes` there, and nothing else about it changed. */
  taken(layer: number): void {
    const bit = 1 << layer;
    this.coming[layer] = false;
    for (const r of this.watched.values()) {
      if (!(r.comes & bit)) continue;
      r.comes &= ~bit;
      r.kept |= bit;
      for (let i = 0; i < r.copies.length; i++) if (this.inside(r, i, layer)) r.depths[i] = r.depths[i]! | bit;
    }
  }

  /** Has copy `i` moved, shown or hidden itself since it was noted? */
  private moved(r: Watched, i: number): boolean {
    const c = r.copies[i]!;
    const shown = shows(c);
    if (!shown || !r.shown[i]) return shown !== r.shown[i];
    const w = c.getWorldMatrix();
    if (w.updateFlag === r.flag[i]) return false;
    // Worked out again isn't moved: a door whose logic sets its turn every frame keeps the same matrix.
    r.flag[i] = w.updateFlag;
    for (let k = 0; k < 16; k++) if (Math.abs(r.at[16 * i + k]! - w.m[k]!) > 1e-6) return true;
    return false;
  }

  /** Copy `i` as it stands now. */
  private note(r: Watched, i: number): void {
    const c = r.copies[i]!;
    r.shown[i] = shows(c);
    if (!r.shown[i]) return;
    const w = c.getWorldMatrix();
    r.flag[i] = w.updateFlag;
    r.at.set(w.m, 16 * i);
    const s = c.getBoundingInfo().boundingSphere;
    r.ball[4 * i] = s.centerWorld.x;
    r.ball[4 * i + 1] = s.centerWorld.y;
    r.ball[4 * i + 2] = s.centerWorld.z;
    r.ball[4 * i + 3] = s.radiusWorld;
  }

  /** Copy `i` changed: out of every depth that has it, and drawn on top wherever it stands now. */
  private change(r: Watched, i: number): void {
    this.leaves(r, i);
    this.note(r, i);
    r.since[i] = this.frame;
    if (!r.busy.includes(i)) r.busy.push(i);
    for (let layer = 0; layer < this.layers; layer++) if (this.inside(r, i, layer)) r.kept &= ~(1 << layer);
  }

  private leaves(r: Watched, i: number): void {
    for (let layer = 0; layer < this.layers; layer++) if (r.depths[i]! & (1 << layer)) this.leaving[layer] ||= this.frame;
    r.depths[i] = 0;
  }

  /** The layers that aren't right about it yet: one with nothing of it in its square is, one where all of it rests is to take it. False: it stays out for good. */
  private rests(m: AbstractMesh, r: Watched): boolean {
    for (let layer = 0; layer < this.layers; layer++) {
      const bit = 1 << layer;
      if (r.kept & bit || this.busyIn(r, layer)) continue;
      if (!this.standsIn(r, layer)) r.kept |= bit;
      else if (this.staysOut(m)) return false;
      else {
        this.coming[layer] = true;
        r.comes |= bit;
      }
    }
    return true;
  }

  private readonly probe: CasterBall = { x: 0, y: 0, z: 0, r: 0 };
  private inside(r: Watched, i: number, layer: number): boolean {
    if (!r.shown[i]) return false;
    const b = this.probe;
    b.x = r.ball[4 * i]!;
    b.y = r.ball[4 * i + 1]!;
    b.z = r.ball[4 * i + 2]!;
    b.r = r.ball[4 * i + 3]!;
    return this.reaches(layer, b);
  }

  /** Does any of it stand in the layer's square? */
  private standsIn(r: Watched, layer: number): boolean {
    for (let i = 0; i < r.copies.length; i++) if (this.inside(r, i, layer)) return true;
    return false;
  }

  /** Does any of it that changed lately? */
  private busyIn(r: Watched, layer: number): boolean {
    for (const i of r.busy) if (this.inside(r, i, layer)) return true;
    return false;
  }
}

interface Watched {
  /** The mesh itself, or each copy of a shared one. */
  copies: readonly AbstractMesh[];
  /** Per copy: its world matrix's update flag and values, its ball, whether it showed, and the frame it last changed. */
  flag: number[];
  at: Float32Array;
  ball: Float32Array;
  shown: boolean[];
  since: number[];
  /** Per copy: the layers (a bit each) whose kept depth has it where it stands. */
  depths: Uint8Array;
  /** The copies that changed in the last STILL_FRAMES frames. */
  busy: number[];
  /** A thin-instanced batch's count of its changes. */
  version: number | null;
  /** The layers (a bit each) whose kept depth is right about it as it stands. */
  kept: number;
  /** The layers (a bit each) in whose square it rests and whose depth hasn't got it yet. */
  comes: number;
}

const shows = (c: AbstractMesh): boolean => !c.isDisposed() && c.isEnabled() && c.isVisible;

/** A thin-instanced caster's count of changes to its copies (`thinVersion`, counted up each time: propBatches.ts; null: it doesn't say). */
export function thinVersion(m: AbstractMesh): number | null {
  const v = (m.metadata as { thinVersion?: number } | null)?.thinVersion;
  return typeof v === 'number' ? v : null;
}

/** An instanced caster's copies, when it names them (`stillCopies`: the doors' shared parts, scenarioVisuals.ts instanceRigidParts; null: it doesn't). */
export function stillCopies(m: AbstractMesh): readonly AbstractMesh[] | null {
  return (m.metadata as { stillCopies?: readonly AbstractMesh[] } | null)?.stillCopies ?? null;
}

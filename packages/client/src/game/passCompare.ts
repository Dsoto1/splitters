import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Material } from '@babylonjs/core/Materials/material';
import type { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { attachQuietly, detachQuietly } from './quietPass.ts';

/**
 * What each of High's passes costs a whole picture (STJ-FIGHT; docs/PERF_TOOLS.md, "Comparing High's passes"). The chip's clock for
 * one part can't say it on a tile-based chip: the parts overlap there, and a part's clock runs on while others draw (the
 * owner's M1 Pro: parts of 108 ms in a picture of 32). So one part at a time is left out for a turn of a bit over a second, and the
 * whole picture is timed: the chip's time, the game's own work and the picture's length.
 *
 * Every turn without a part stands between two ordinary ones and is held against those two, so what the fight around does
 * meanwhile cancels; several rounds say how far the answers scatter. Nothing is rebuilt: passes are taken off the camera and
 * put back in their places (quietPass.ts), the shadow maps keep their last picture, the effects aren't drawn. At most one change a
 * second. Everything is put back at the end, when it is stopped, when the match ends and when the picture's size changes.
 */

/** A part that can be left out: how, and how it comes back. */
export interface Part {
  name: string;
  /** Leaves it out; what it gives back undoes it. Null: it isn't there. */
  off: () => (() => void) | null;
}

export const TURN_MS = 1250;
/** With Reduce flashing on, longer turns and fewer rounds in the same time: a change every 1.7 s. */
export const CALM_TURN_MS = 1700;
export const ROUNDS = 6;
export const CALM_ROUNDS = 4;
/** The start of a turn isn't counted: pictures still on their way from the turn before, and the change's own work. */
export const SETTLE_MS = 350;

export interface Sample {
  /** The picture's start (ms, the page's clock), its length, the game's own work, the chip's time (-1: not timed). */
  at: number;
  dt: number;
  work: number;
  gpu: number;
}

type Means = { n: number; dt: number; work: number; gpu: number };
export interface Turn extends Means {
  /** The part left out, or null for an ordinary turn. */
  part: string | null;
}

export interface PartResult {
  name: string;
  /** Turns that could be held against ordinary ones on both sides. */
  turns: number;
  /** What the part costs a picture (ms; above 0: the picture is cheaper without it), and how far off that may be (the standard error over the turns). */
  dt: [number, number];
  work: [number, number];
  gpu: [number, number];
}

const mean = (v: readonly number[]): number => (v.length ? v.reduce((t, x) => t + x, 0) / v.length : Number.NaN);

/** A turn's pictures as one: averages (the chip's over the pictures it was timed in). */
export function turnOf(part: string | null, pictures: readonly Sample[]): Turn {
  const timed = pictures.filter((p) => p.gpu >= 0);
  return { part, n: pictures.length, dt: mean(pictures.map((p) => p.dt)), work: mean(pictures.map((p) => p.work)), gpu: mean(timed.map((p) => p.gpu)) };
}

/** Each part's cost from the turns in order: an ordinary turn before and after it, less the turn without it. */
export function resultsOf(turns: readonly Turn[]): PartResult[] {
  const names = [...new Set(turns.map((t) => t.part).filter((n): n is string => n !== null))];
  return names.map((name) => {
    const d = { dt: [] as number[], work: [] as number[], gpu: [] as number[] };
    turns.forEach((t, i) => {
      const a = turns[i - 1];
      const b = turns[i + 1];
      if (t.part !== name || !a || !b || a.part || b.part || !a.n || !b.n || !t.n) return;
      for (const k of ['dt', 'work', 'gpu'] as const) {
        const x = (a[k] + b[k]) / 2 - t[k];
        if (Number.isFinite(x)) d[k].push(x);
      }
    });
    const told = (v: number[]): [number, number] => {
      if (!v.length) return [Number.NaN, Number.NaN];
      const m = mean(v);
      return [m, v.length > 1 ? Math.sqrt(v.reduce((t, x) => t + (x - m) ** 2, 0) / (v.length - 1) / v.length) : Number.NaN];
    };
    return { name, turns: d.dt.length, dt: told(d.dt), work: told(d.work), gpu: told(d.gpu) };
  });
}

/** Post effects off a camera and back where they stood. Null: none of them is on it. */
function passesOff(camera: Camera, names: RegExp, also?: () => () => void): (() => void) | null {
  const chain = (camera as unknown as { _postProcesses: (PostProcess | null)[] })._postProcesses;
  const taken = chain.map((p, i) => ({ p, i })).filter((x): x is { p: PostProcess; i: number } => !!x.p && names.test(x.p.name));
  if (!taken.length) return null;
  for (const { p } of taken) detachQuietly(camera, p);
  const back = also?.();
  return () => {
    back?.();
    // (Only into a place still free on this camera: a pipeline built anew meanwhile has its own.)
    for (const { p, i } of taken) if (chain[i] === null && !chain.includes(p)) attachQuietly(camera, p, i);
  };
}

/** A map that keeps its last picture for as long as it is off. */
function mapRests(map: RenderTargetTexture | null | undefined): () => void {
  if (!map) return () => {};
  const rate = map.refreshRate;
  map.refreshRate = 0;
  return () => void (map.refreshRate = rate);
}

/**
 * High's parts as they can be left out from outside. Not among them: the final look (without it the picture jumps in brightness)
 * and multisampling (changing it builds the passes anew). `effects`: the combat effects' materials (godotVfx.ts).
 */
export function highParts(scene: Scene, effects: () => Iterable<Material>): Part[] {
  const camera = () => scene.activeCamera;
  const post = (names: RegExp, also?: () => () => void) => () => {
    const c = camera();
    return c ? passesOff(c, names, also) : null;
  };
  const parts: Part[] = [
    { name: 'ambient occlusion', off: post(/^(SSAOOriginalSceneColor|ssao|BlurH|BlurV|ssaoCombine)$/) },
    { name: 'bloom', off: post(/^(highlights|horizontal blur|vertical blur|bloomMerge)$/) },
    // (The shafts' own half-size picture of what stands before the sun rests with them.)
    { name: 'fog and sun shafts', off: post(/^(heightFog|sunRays)$/, () => mapRests(camera()?.customRenderTargets.concat(scene.customRenderTargets).find((t) => t.name === 'volumetricLightScatteringMap'))) },
    {
      name: 'drawing the shadow maps',
      off: () => {
        const maps = scene.lights.flatMap((l) => [...(l.getShadowGenerators()?.values() ?? [])].map((g) => g.getShadowMap()));
        if (!maps.some(Boolean)) return null;
        const back = maps.map(mapRests);
        return () => back.forEach((b) => b());
      },
    },
    {
      name: 'combat effects',
      off: () => {
        // A material that says it isn't ready leaves its pieces out; one made meanwhile is asked before the next picture.
        const held = new Map<Material, () => void>();
        const hold = () => {
          for (const m of effects()) {
            if (held.has(m)) continue;
            const own = { isReady: Object.getOwnPropertyDescriptor(m, 'isReady'), sub: Object.getOwnPropertyDescriptor(m, 'isReadyForSubMesh') };
            m.isReady = () => false;
            m.isReadyForSubMesh = () => false;
            held.set(m, () => {
              if (own.isReady) Object.defineProperty(m, 'isReady', own.isReady);
              else delete (m as Partial<Material>).isReady;
              if (own.sub) Object.defineProperty(m, 'isReadyForSubMesh', own.sub);
              else delete (m as Partial<Material>).isReadyForSubMesh;
            });
          }
        };
        hold();
        const watch = scene.onBeforeRenderObservable.add(hold);
        return () => {
          scene.onBeforeRenderObservable.remove(watch);
          for (const back of held.values()) back();
        };
      },
    },
  ];
  return [
    ...parts,
    {
      name: 'all of these',
      off: () => {
        const back = parts.map((p) => p.off()).filter((b): b is () => void => !!b);
        return back.length ? () => back.reverse().forEach((b) => b()) : null;
      },
    },
  ];
}

export interface CompareReport {
  turnMs: number;
  settleMs: number;
  rounds: number;
  /** Whether it ran to its end. */
  whole: boolean;
  /** An ordinary turn's averages. */
  ordinary: { dt: number; work: number; gpu: number };
  parts: PartResult[];
  turns: Turn[];
}

export class PassCompare {
  private readonly turns: Turn[] = [];
  private readonly plan: (Part | null)[] = [];
  private samples: Sample[] = [];
  private index = -1;
  private since = 0;
  private back: (() => void) | null = null;
  private closing: { part: string | null; from: number; to: number }[] = [];
  private over = false;
  readonly turnMs: number;
  readonly rounds: number;

  constructor(parts: readonly Part[], calm = false) {
    this.turnMs = calm ? CALM_TURN_MS : TURN_MS;
    this.rounds = calm ? CALM_ROUNDS : ROUNDS;
    // Ordinary, a part, ordinary, the next …, each round in another order so that no part always follows the same one.
    for (let r = 0; r < this.rounds; r++) for (let i = 0; i < parts.length; i++) this.plan.push(null, parts[(i * (r % 2 ? parts.length - 1 : 1) + r) % parts.length]!);
    this.plan.push(null);
  }

  /** How long it takes in all (ms). */
  get lasts(): number {
    return this.plan.length * this.turnMs;
  }
  /** Turns done, of all. */
  get progress(): [number, number] {
    return [Math.max(0, this.index), this.plan.length];
  }

  /** Before each picture. False: it is over (everything is back). */
  step(now: number): boolean {
    if (this.over) return false;
    if (this.index >= 0 && now - this.since < this.turnMs) return true;
    if (this.index >= 0) this.close(now);
    this.index++;
    this.since = now;
    if (this.index >= this.plan.length) {
      this.stop();
      return false;
    }
    const part = this.plan[this.index]!;
    if (part) this.back = part.off();
    this.closing.push({ part: part?.name ?? null, from: now + SETTLE_MS, to: Number.POSITIVE_INFINITY });
    // A part that isn't there has no turn of its own.
    if (part && !this.back) this.closing.at(-1)!.to = 0;
    return true;
  }

  private close(now: number): void {
    const t = this.closing.at(-1)!;
    if (t.to !== 0) t.to = now;
    this.back?.();
    this.back = null;
  }

  /** A picture's figures, whenever they come (the chip's come some pictures later). */
  note(s: Sample): void {
    this.samples.push(s);
  }

  /** Everything back, now. */
  stop(): void {
    if (this.over) return;
    this.over = true;
    this.back?.();
    this.back = null;
  }

  report(): CompareReport {
    const whole = this.index >= this.plan.length;
    this.turns.length = 0;
    // (A picture belongs to the turn it started in, if it also ended there.)
    for (const t of this.closing) if (Number.isFinite(t.to) && t.to > 0) this.turns.push(turnOf(t.part, this.samples.filter((s) => s.at >= t.from && s.at + s.dt <= t.to)));
    const plain = this.turns.filter((t) => !t.part && t.n);
    const o = (k: 'dt' | 'work' | 'gpu') => mean(plain.map((t) => t[k]).filter(Number.isFinite));
    return { turnMs: this.turnMs, settleMs: SETTLE_MS, rounds: this.rounds, whole, ordinary: { dt: o('dt'), work: o('work'), gpu: o('gpu') }, parts: resultsOf(this.turns), turns: this.turns };
  }
}

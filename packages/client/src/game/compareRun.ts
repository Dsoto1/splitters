import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import { GpuTimes } from './gpuTimes.ts';
import { PassCompare, highParts, type CompareReport } from './passCompare.ts';
import { perfProbe } from './perfProbe.ts';
import { gpuName } from './perfOverlay.ts';
import type { RecorderContext } from './perfRecorder.ts';

/** The comparison's file (tools/perf/compare.mjs reads it). */
export const COMPARE_FORMAT = 'tiletrigger-pass-compare';
/** Moved further than this (metres), the views weren't the same: the file says so. */
export const STILL_M = 1;

/**
 * One run of the pass comparison in a match (Pause → Settings → Advanced: performance → Compare graphics passes): it waits until the
 * menu is closed, leaves High's parts out in turns (passCompare.ts) while the player stands still, and gives the file's object.
 */
export class CompareRun {
  private readonly gpu: GpuTimes | null;
  private readonly compare: PassCompare;
  private readonly head: RecorderContext;
  private began = 0;
  private from: RecorderContext['pos'] = null;
  private moved = 0;
  private checked = 0;
  private readonly offResize: () => void;
  private over = false;

  constructor(
    private readonly scene: Scene,
    effects: () => Iterable<Material>,
    private readonly ctx: () => RecorderContext,
    calm: boolean,
    /** Over: the file's object (null: it was stopped before a first turn). */
    private readonly done: (file: object | null, whole: boolean) => void,
  ) {
    this.head = ctx();
    this.compare = new PassCompare(highParts(scene, effects), calm);
    this.gpu = GpuTimes.make(scene);
    if (this.gpu) {
      this.gpu.wholeOnly = true;
      this.gpu.paused = true;
      this.gpu.onPicture = (at, dt, work, gpu) => this.compare.note({ at, dt, work, gpu });
    }
    perfProbe.use('compare', true);
    // (A new size builds High's targets anew: everything back first.)
    const engine = scene.getEngine();
    const o = engine.onResizeObservable.add(() => this.stop());
    this.offResize = () => void engine.onResizeObservable.remove(o);
  }

  get seconds(): number {
    return Math.round(this.compare.lasts / 1000);
  }

  /** Before each picture (`menu`: the pause menu is open; it draws itself and stops the hands, so the run waits or ends). */
  frame(now: number, menu: boolean): void {
    if (this.over) return;
    if (!this.began) {
      if (menu) return;
      this.began = now;
      this.from = this.ctx().pos;
      if (this.gpu) this.gpu.paused = false;
    } else if (menu) return this.stop();
    // (A second to stand still.)
    if (now - this.began < 1000) return;
    if (now - this.checked > 1000) {
      this.checked = now;
      const p = this.ctx().pos;
      if (p && this.from) this.moved = Math.max(this.moved, Math.hypot(p[0] - this.from[0], p[2] - this.from[2]));
    }
    if (!this.compare.step(now)) this.stop();
  }

  /** After each picture: the page's figures of the one before (the chip's come later and bring them along). */
  noteFrame(): void {
    const f = perfProbe.last;
    if (!f || this.over) return;
    perfProbe.last = null;
    if (f.start === undefined) return;
    const work = f.sim + f.msg + f.js + f.render;
    if (this.gpu) this.gpu.note(f.start, f.dt, work);
    else this.compare.note({ at: f.start, dt: f.dt, work, gpu: -1 });
  }

  /** Everything back, and the file. Also when the match ends. */
  stop(): void {
    if (this.over) return;
    this.over = true;
    this.compare.stop();
    this.offResize();
    perfProbe.use('compare', false);
    const r = this.compare.report();
    this.gpu?.dispose();
    this.done(r.turns.length ? this.file(r) : null, r.whole);
  }

  private file(r: CompareReport): object {
    const x = this.head;
    const round = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);
    const pair = (p: [number, number]) => p.map(round);
    return {
      format: COMPARE_FORMAT,
      version: 1,
      app: `${__APP_VERSION__} (${__ASSET_VERSION__})`,
      made: new Date().toISOString(),
      machine: { browser: navigator.userAgent, gpu: gpuName() },
      match: { map: x.map, mode: x.mode, weaponSet: x.weaponSet ?? null, roster: x.roster ?? null },
      view: { renderSize: x.renderSize ?? null, scaling: x.scaling ?? null, samples: x.samples ?? null, pos: this.from },
      chipTimed: !!this.gpu,
      disjoint: this.gpu?.disjoint ?? null,
      movedM: round(this.moved),
      stoodStill: this.moved <= STILL_M,
      whole: r.whole,
      rounds: r.rounds,
      turnMs: r.turnMs,
      settleMs: r.settleMs,
      ordinary: { dt: round(r.ordinary.dt), work: round(r.ordinary.work), gpu: round(r.ordinary.gpu) },
      // Each part: what it costs a picture (ms) and how far off that may be, in the picture's length, the game's own work and the chip's time.
      parts: r.parts.map((p) => ({ name: p.name, turns: p.turns, dt: pair(p.dt), work: pair(p.work), gpu: pair(p.gpu) })),
      turns: r.turns.map((t) => ({ part: t.part, n: t.n, dt: round(t.dt), work: round(t.work), gpu: round(t.gpu) })),
    };
  }
}

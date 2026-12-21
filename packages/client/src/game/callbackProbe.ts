/**
 * R04-CALLBACK (proto only, never merged): every display callback the engine's loop gets, stamped on arrival BEFORE
 * the frame cap's FramePacer.tick() decides whether to draw. Loaded with `?cbprobe=1` (any build of this branch); off,
 * nothing changes. Per callback: the browser's rAF timestamp, when our callback started (performance.now), whether
 * the pacer accepted or skipped it, the work inside main.ts frame() (the menu, match or editor frame), when the
 * engine's whole callback ended (its beginFrame/endFrame included), and the cap. From those: the time since the last
 * callback, since the last accepted one, and what stays unexplained (callback interval minus the engine's own time).
 * Where the browser has it (Chromium), long animation frames (LoAF) are kept too, to name the outside time's scripts.
 * `window.__cbProbe.rows()` reads the rows, `.save()` downloads them as JSON (the owner's recorder could carry it).
 */
export interface CallbackRow {
  /** The browser's rAF timestamp (ms, the frame's start as the browser reports it). */
  raf: number;
  /** Our callback's start (performance.now). */
  entry: number;
  /** Whether the frame cap drew on this callback. */
  accepted: boolean;
  /** main.ts frame()'s work (0 when skipped). */
  work: number;
  /** The engine's whole callback ended (its frame begin and end included). */
  exit: number;
  /** The frame cap at the time (0: none). */
  cap: number;
}

const MAX = 40000;
const rows: CallbackRow[] = [];
const loaf: { start: number; duration: number; blocking: number; render: number; scripts: { invoker: string; source: string; duration: number }[] }[] = [];
let current: CallbackRow | null = null;

export const callbackProbeOn = typeof location !== 'undefined' && new URLSearchParams(location.search).get('cbprobe') === '1';

/** The engine's display callbacks go through this (Babylon's customAnimationFrameRequester). */
export function probeRequester(): { requestAnimationFrame: (f: (t: number) => void) => number } {
  return {
    requestAnimationFrame: (f) =>
      window.requestAnimationFrame((raf) => {
        const row: CallbackRow = { raf, entry: performance.now(), accepted: false, work: 0, exit: 0, cap: 0 };
        current = row;
        try {
          f(raf);
        } finally {
          row.exit = performance.now();
          current = null;
          if (rows.length >= MAX) rows.shift();
          rows.push(row);
        }
      }),
  };
}

/** main.ts frame(): the pacer's answer and the cap. */
export function noteDecision(accepted: boolean, cap: number): void {
  if (current) {
    current.accepted = accepted;
    current.cap = cap;
  }
}

/** main.ts frame(): the work done on an accepted callback. */
export function noteWork(ms: number): void {
  if (current) current.work = ms;
}

if (callbackProbeOn) {
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { startTime: number; duration: number; blockingDuration?: number; renderStart?: number; scripts?: { invoker?: string; sourceURL?: string; duration: number }[] }[]) {
        if (loaf.length >= 5000) loaf.shift();
        loaf.push({
          start: e.startTime,
          duration: e.duration,
          blocking: e.blockingDuration ?? 0,
          render: e.renderStart ?? 0,
          scripts: (e.scripts ?? []).slice(0, 5).map((s) => ({ invoker: s.invoker ?? '', source: (s.sourceURL ?? '').replace(/^.*\//, ''), duration: s.duration })),
        });
      }
    }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {
    // Not offered (Safari, Firefox): rows only.
  }
  (window as unknown as { __cbProbe: unknown }).__cbProbe = {
    rows: () => rows,
    loaf: () => loaf,
    reset: () => {
      rows.length = 0;
      loaf.length = 0;
    },
    save: () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ format: 'tiletrigger-cbprobe', version: 1, ua: navigator.userAgent, rows, loaf })], { type: 'application/json' }));
      a.download = `cbprobe-${Date.now()}.json`;
      a.click();
    },
  };
}

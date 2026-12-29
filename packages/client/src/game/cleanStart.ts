import { perfOn } from './perfSwitches.ts';

/**
 * The browser's big clean-up, asked for behind the loading screen (BIG-COLLECTION, docs/perf/2026-12-29-clean-start.md).
 * What loading and an earlier match leave behind stays in the page's memory until the browser decides to clean up; the
 * owner's recording of 2026-12-29 began with 3.1 GB in use, and the clean-up came two minutes into the match: 1.1 s of
 * standing still, 1.2 GB left. A page can't ask for a clean-up, but Chrome starts one when a page asks for much more
 * room at once. So a room of `ROOM_BYTES` is asked for and dropped, never written to (the system hands out none of it
 * in earnest), until memory has fallen or `TRIES` are used.
 * Only where Chrome says how much is in use, on a computer with 8 GB or more, and when there is something to clean.
 */
export const CLEAN_FROM_BYTES = 1e9;
export const ROOM_BYTES = 1024 * 1024 * 1024;
const TRIES = 3;
/** Fallen by this share of what was in use: the clean-up has been. */
const FALLEN = 0.03;
const WAIT_MS = 60;

interface Page {
  used: () => number | null;
  /** GB, as the browser tells it (Chrome); undefined elsewhere. */
  deviceGB: number | undefined;
  touch: boolean;
  room: (bytes: number) => void;
  wait: (ms: number) => Promise<void>;
  now: () => number;
}

function thisPage(): Page {
  const mem = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return {
    used: () => mem?.usedJSHeapSize ?? null,
    deviceGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    touch: matchMedia('(pointer: coarse)').matches,
    room: (bytes) => void new ArrayBuffer(bytes),
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    now: () => performance.now(),
  };
}

/** What the last one did, for a recording: MB in use before and after, and how long it took (ms). */
export let lastCleanStart: { beforeMB: number; afterMB: number; ms: number; tries: number } | null = null;

export async function cleanStart(page: Page | null = null): Promise<void> {
  lastCleanStart = null;
  if (!perfOn('cleanstart')) return;
  const p = page ?? thisPage();
  const before = p.used();
  if (before === null || before < CLEAN_FROM_BYTES || p.touch || (p.deviceGB ?? 0) < 8) return;
  const t0 = p.now();
  let tries = 0;
  let after = before;
  while (tries < TRIES && after > before * (1 - FALLEN)) {
    tries++;
    try {
      p.room(ROOM_BYTES);
    } catch {
      break; // No such room to be had: the browser cleans up in its own time, as before.
    }
    await p.wait(WAIT_MS);
    after = p.used() ?? before;
  }
  lastCleanStart = { beforeMB: Math.round(before / 1e6), afterMB: Math.round(after / 1e6), ms: Math.round(p.now() - t0), tries };
}

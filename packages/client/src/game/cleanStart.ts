import { perfOn } from './perfSwitches.ts';

/**
 * The browser's big clean-up, asked for behind the loading screen (docs/perf/2026-12-29-clean-start.md). What loading
 * leaves behind stays in the page's memory until the browser decides to clean up, which used to be a few seconds into
 * the fight, or much later where it lets memory grow (the owner's recording of 2026-12-29: 3.1 GB in use at its start,
 * then 1.1 s of standing still two minutes in). A page can't ask for a clean-up, but Chrome starts one when a page asks
 * for much more room at once. So room for `ROOM_BYTES` is asked for and dropped, never written to (the system hands out
 * none of it in earnest). Nothing waits for it: the clean-up goes on in small steps while the countdown runs.
 * Only where Chrome says how much is in use, on a computer with 8 GB or more, and when there is something to clean.
 */
export const CLEAN_FROM_BYTES = 1e9;
export const ROOM_BYTES = 1024 * 1024 * 1024;

interface Page {
  used: number | null;
  /** GB, as the browser tells it (Chrome); undefined elsewhere. */
  deviceGB: number | undefined;
  touch: boolean;
  room: (bytes: number) => void;
}

const thisPage = (): Page => ({
  used: (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null,
  deviceGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  touch: (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || /Android/i.test(navigator.userAgent), // A tablet with a mouse too.
  room: (bytes) => void new ArrayBuffer(bytes),
});

/** True when the clean-up was asked for. */
export function cleanStart(page?: Page): boolean {
  if (!perfOn('cleanstart')) return false;
  const p = page ?? thisPage();
  if (p.used === null || p.used < CLEAN_FROM_BYTES || p.touch || (p.deviceGB ?? 0) < 8) return false;
  try {
    p.room(ROOM_BYTES);
    return true;
  } catch {
    return false; // No such room to be had: the browser cleans up in its own time, as before.
  }
}

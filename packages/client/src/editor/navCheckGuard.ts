/**
 * The navigation check's crash-loop guard (docs/perf/2026-11-29-mapmaker-stjasper.md, fix 1a). A navigation check
 * builds the bots' navmesh of the whole map in a worker; if that ever takes the tab down (the owner's St. Jasper's
 * remix, 2026-11-29: "Aw, Snap! Out of memory" 0.6 s into the check, again after every reload), MapMaker must still
 * open. So a mark is written to this browser's storage as a check starts and taken away when it answers, when it is
 * stopped, and when the page closes normally (`pagehide`). A mark still there when MapMaker starts means the last
 * session ended in the middle of a check without closing: MapMaker opens with navigation checks off and says so.
 *
 * localStorage, not sessionStorage: a crashed tab closed and the map opened in a new one is the same loop. (A second
 * MapMaker tab opened while another is checking sees the mark too: it opens with checks off and the same notice,
 * one click from on.)
 */
const KEY = 'tiletrigger.editor.navCheck';

/** What a check's mark says: which map, and when it started. */
export interface NavCheckMark {
  map: string;
  at: string;
}

const store = (): Storage | null => {
  try {
    return localStorage;
  } catch {
    return null;
  }
};

/** A check starts on `map`. */
export function markNavCheck(map: string, s: Storage | null = store()): void {
  try {
    s?.setItem(KEY, JSON.stringify({ map, at: new Date().toISOString() } satisfies NavCheckMark));
  } catch {
    /* storage refused: no guard this time */
  }
}

/** The check answered, was stopped, or the page is closing normally. */
export function clearNavCheck(s: Storage | null = store()): void {
  try {
    s?.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
}

/**
 * At MapMaker's start: the mark the last session left in the middle of a check (it ended without closing), taken
 * away (one safe start per crash), or null.
 */
export function takeCrashedCheck(s: Storage | null = store()): NavCheckMark | null {
  let raw: string | null = null;
  try {
    raw = s?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;
  clearNavCheck(s);
  try {
    const m = JSON.parse(raw) as Partial<NavCheckMark>;
    return { map: typeof m.map === 'string' ? m.map : '', at: typeof m.at === 'string' ? m.at : '' };
  } catch {
    return { map: '', at: '' };
  }
}

/**
 * The chunks a match loads on demand that bring their own stylesheet, each through one loader made here, at module
 * level (M01; docs/perf/2026-12-20-m01-recap-retention.md).
 *
 * Vite's preload helper puts a chunk's stylesheet in the page as a `<link>` with `load` and `error` listeners that it
 * never removes, so they live as long as the page; the `error` listener's scope holds the loader the helper was given.
 * A loader written inline in a session method (an `import()` call in its body) shares that method's closure context,
 * and with it `this`: the first session to load the chunk stayed reachable from the page's head for good, and with it
 * its view and its disposed scene (GPT, PHASE4-ENDURANCE.md, "M01"). A loader made here closes over this module only.
 * Only the first load of each stylesheet adds listeners (later ones find the link), so at most one session per stylesheet was held.
 *
 * Session code imports these instead of writing `import()` itself; types still come from `typeof import(...)`.
 */
import { styleRetry, type StyleDocument } from './styleRetry.ts';

// (M01-css-retry) A stylesheet that failed once is asked for again before the next load: styleRetry.ts. One record for
// the page, made when this module loads; none without a document (tests that import session code).
const styles = typeof document === 'undefined' ? null : styleRetry(document as unknown as StyleDocument);

/** A chunk's load, after the swap of its own stylesheet if that failed (at once when it hasn't); `chunk` is its name. */
const afterStyles = <T>(chunk: string, load: () => Promise<T>): Promise<T> => {
  const ready = styles?.retry([chunk]);
  return ready ? ready.then(load) : load();
};

/** The death recap (deathRecap.ts and deathRecap.css). */
export const loadDeathRecap = () => afterStyles('deathRecap', () => import('./deathRecap.ts'));

/** The practice range's weapon picker (rangePicker.ts and its stylesheet). */
export const loadRangePicker = () => afterStyles('rangePicker', () => import('./rangePicker.ts'));

/** The pause menu's Loadout… panel (gunsmithPanel.ts and its stylesheet). */
export const loadGunsmithPanel = () => afterStyles('gunsmithPanel', () => import('../frontend/gunsmithPanel.ts'));

import { finishBoot } from './boot.ts';
import { reportBreak } from './crashReport.ts';

/**
 * Screen changes that load code on the way (docs/LOADING.md, "When a screen doesn't load"): the menu, MapMaker, a
 * quick-start match, the tutorial and ranges, a match's code. Each is a route. Only the latest route may take the
 * screen: one that finishes after a newer one started (or after Back) does nothing. One that fails (a file that didn't
 * come: offline, or an update replaced it) says so with Retry and Back instead of leaving a blank screen; one still
 * loading after ROUTE_SLOW_MS says that, with Back, and goes on loading. Back cancels it and goes where it says
 * (the menu, MapMaker); Reload is offered where trying again in the page can't work (a failed import), never done by itself. The panel is #route-fail in index.html (calm: no animation).
 */
export type RouteState = 'failed' | 'slow';
export interface RouteView {
  /** `retry` null: Reload in its place; `back` null: no Back. */
  show(kind: RouteState, retry: (() => void) | null, back: (() => void) | null): void;
  hide(): void;
}

export const ROUTE_SLOW_MS = 15_000;
/** The browsers' words for an import or fetch that didn't load (Chrome, Safari, Firefox). */
const LOAD_FAILURE = /dynamically imported module|Importing a module script failed|Failed to fetch|NetworkError|Load failed/i;
/**
 * An import that didn't load: the browser keeps it failed for the page's life (Chromium asks no second time), so
 * trying again in the page can't work; Reload does (the route's URL or MapMaker's draft brings the player back).
 */
const IMPORT_FAILURE = /dynamically imported module|Importing a module script failed/i;

let current = 0;
let view: RouteView = {
  show(kind, retry, back) {
    const el = document.getElementById('route-fail');
    if (!el) return;
    finishBoot();
    el.dataset.kind = kind;
    el.setAttribute('role', kind === 'failed' ? 'alert' : 'status');
    el.querySelector('p')!.textContent =
      kind === 'slow' ? 'This is taking longer than it should. Still loading: wait, reload, or go back.' : retry ? "This screen didn't load. Check your connection and try again." : "This screen didn't load: the connection dropped, or a new version just came out. Reload to try again.";
    const [r, re, b] = el.querySelectorAll('button');
    r!.hidden = !retry;
    b!.hidden = !back;
    re!.hidden = !!retry;
    r!.onclick = retry;
    b!.onclick = back;
    el.hidden = false;
    // A failure takes the keys (Enter tries again); a slow start doesn't (a key pressed while loading mustn't act).
    if (kind === 'failed') (retry ? r : re)!.focus();
  },
  hide() {
    const el = document.getElementById('route-fail');
    if (el) el.hidden = true;
  },
};

/** Browser-free tests: draw the panel elsewhere. */
export function setRouteView(v: RouteView): void {
  view = v;
}

export const isCurrentRoute = (token: number): boolean => token === current;

/**
 * Run a route: `run` gets its token and checks isCurrentRoute(token) after each wait, before it takes the screen.
 * `back`: where Back goes (null: no Back, e.g. the menu itself). Never rejects.
 */
export function guardRoute(run: (token: number) => Promise<unknown>, back: (() => unknown) | null, slowMs = ROUTE_SLOW_MS): Promise<void> {
  const token = ++current;
  view.hide();
  const retry = (): void => void guardRoute(run, back, slowMs);
  const leave = back && ((): void => (current++, view.hide(), void back()));
  const slow = setTimeout(() => token === current && view.show('slow', null, leave), slowMs);
  return run(token)
    .then(
      () => {
        if (token === current) view.hide();
      },
      (e: unknown) => {
        if (token !== current) return;
        console.error('screen failed to load', e);
        // A file that didn't come isn't a bug; anything else is still offered as a crash report (crashReport.ts).
        const message = String((e as Error)?.message ?? e);
        if (!LOAD_FAILURE.test(message)) reportBreak('rejection', e);
        view.show('failed', IMPORT_FAILURE.test(message) ? null : retry, leave);
      },
    )
    .finally(() => clearTimeout(slow));
}

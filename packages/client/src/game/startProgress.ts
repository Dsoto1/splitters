// A local match's start as the page shows it (GPT audit WK03; docs/LOADING.md, "A start that takes long"): the
// stages the match says as it starts (matchHost.ts `stage` messages), each a line under the loading screen's bar.
// Kept free of game code: session.ts and the match's own files both read it.
import { START_CANCELLED } from '../loadingScreen.ts';

/**
 * Where a local match's start is, as the match tells the page (FromSimHost `stage`; a page from before ignores it, a
 * match from before never says it):
 * - `warmup`: the match waits for One-tap Play's navmesh warm-up, started while the menu was up;
 * - `warmed`: that warm-up is over;
 * - `physics`: loading the match code, physics and navigation;
 * - `navmesh`: making the match (the map's navmesh, unless one is kept);
 * - `made`: the match is made; its welcome comes next.
 */
export type StartStage = 'warmup' | 'warmed' | 'physics' | 'navmesh' | 'made';

const LINES: Record<StartStage, string> = {
  warmup: 'Preparing the map',
  warmed: 'Starting the match',
  physics: 'Starting the match: physics',
  navmesh: "Starting the match: the bots' paths",
  made: 'Starting the match: almost ready',
};

/** The loading screen's detail line for a stage. */
export function startStageLine(stage: StartStage): string {
  return LINES[stage] ?? '';
}

/** A start without its welcome this long shows "Still starting… (N s)" and a way back (it never ends by itself). */
export const START_SLOW_MS = 15_000;

/** The slow start's line, or null before START_SLOW_MS: whole seconds, so it changes once a second, steadily. */
export function slowStartLine(ms: number): string | null {
  return ms < START_SLOW_MS ? null : `Still starting… (${Math.floor(ms / 1000)} s)`;
}

/** The session's exit reason when the player leaves a slow start (the menu shows it as a note: loadingScreen.ts). */
export { START_CANCELLED };

/** The way back's label: the session's own when it goes back somewhere (MapMaker, the Armory), else the menu. */
export function slowStartBack(exitLabel: string): string {
  return /^Back to /.test(exitLabel) ? exitLabel : 'Back to menu';
}

/**
 * While a local match starts: once it has taken START_SLOW_MS, the loading screen says "Still starting… (N s)" with a
 * button that goes back (`back`: the session's exit, which closes the transport). Keyboard (it takes the focus; Tab
 * reaches it, Enter or Space presses it) and controller (A or B) reach it. No blinking: the count steps once a second.
 * Gone at the welcome (`started`) or when the session ends (`signal`).
 */
export function watchSlowStart(o: { since: number; started: () => boolean; back: () => void; label: string; signal: AbortSignal; onPad: (f: (button: number) => void) => () => void; padBack: readonly number[] }): void {
  let row: HTMLElement | null = null;
  let count: HTMLElement | null = null;
  let offPad: (() => void) | null = null;
  const done = () => {
    window.clearInterval(timer);
    offPad?.();
    offPad = null;
    row?.remove();
    row = null;
  };
  const look = () => {
    if (o.signal.aborted || o.started()) return done();
    const line = slowStartLine(performance.now() - o.since);
    if (!line) return;
    if (!row) {
      const screen = document.getElementById('loading-screen');
      if (!screen) return;
      row = document.createElement('div');
      row.className = 'ls-slow';
      row.id = 'ls-slow';
      count = document.createElement('span');
      count.className = 'ls-slow-count';
      const button = document.createElement('button');
      button.type = 'button';
      button.id = 'ls-back';
      button.textContent = o.label;
      button.addEventListener('click', () => {
        done();
        o.back();
      });
      row.append(count, button);
      screen.append(row);
      button.focus({ preventScroll: true });
      offPad = o.onPad((b) => o.padBack.includes(b) && button.click());
    }
    if (count && count.textContent !== line) count.textContent = line;
  };
  const timer = window.setInterval(look, 1000);
  o.signal.addEventListener('abort', done);
}
